"""The digital library API (/api/library/): public discovery, search and details; hosted files; the personal library
(bookmarks, private collections, reading history and progress, private notes); grounded AI summaries; and the
administration endpoints (stats, import runs and logs, retry, URL import, review queue, bulk actions).

Text from sources is stored as plain text and returned as JSON (the frontend renders it as text, never HTML).
"""
from __future__ import annotations

import logging
from collections import Counter

from django.core.cache import cache
from django.db import IntegrityError, transaction
from django.db.models import Case, Count, F, IntegerField, Q, Value, When
from django.http import FileResponse, Http404
from django.shortcuts import get_object_or_404
from django.utils import timezone
from django.utils.text import slugify
from rest_framework import permissions, status
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView

from accounts.permissions import IsControlTowerAdmin

from . import taxonomy
from .importer import ensure_source, import_records, retry_failed
from .models import (LibraryBookmark, LibraryCollection, LibraryCollectionItem, LibraryImportRun, LibraryNote,
                     LibraryReadingProgress, LibraryResource, LibrarySource)

logger = logging.getLogger(__name__)

MAX_PAGE_SIZE = 48
HOME_CACHE_KEY = 'library:home:v1'
CATEGORY_LABELS = dict(LibraryResource.CATEGORY_CHOICES)
ACCESS_LABELS = dict(LibraryResource.ACCESS_CHOICES)
FORMAT_LABELS = dict(LibraryResource.FORMAT_CHOICES)
SORTS = ('relevance', 'recent', 'year', 'title', 'popular')
# Records whose file the source itself offers to everyone: we may link to the source's PDF (a link, not a copy).
OPEN_AT_SOURCE = ('download', 'public_domain', 'open_access', 'external')
INDEXABLE_CATEGORIES = ('book', 'guideline', 'syllabus', 'study_material')


# --------------------------------------------------------------------------------------------------- serialising
def _subjects(resource):
    return [{'slug': s, 'name': taxonomy.SUBJECTS[s][0]} for s in resource.subject_list() if s in taxonomy.SUBJECTS]


def _downloadable(resource) -> bool:
    return resource.hostable and bool(resource.file or resource.download_url)


def indexable_q() -> Q:
    """Records worth a search-engine entry: our curated list, editor-checked records, and books, guidelines and
    syllabi with a description. The thousands of article records (an abstract that is also on PubMed, or only a
    title and a link) stay out of the index; their pages are noindex, follow."""
    return (Q(source__key='curated') | Q(metadata_origin='human')
            | (Q(category__in=INDEXABLE_CATEGORIES) & ~Q(description='')))


def indexable(r) -> bool:
    if r.status != 'published':
        return False
    if (r.source_id and r.source.key == 'curated') or r.metadata_origin == 'human':
        return True
    return r.category in INDEXABLE_CATEGORIES and bool(r.description)


def card(resource) -> dict:
    description = resource.description or ''
    return {
        'id': resource.pk,
        'title': resource.title,
        'subtitle': resource.subtitle,
        'authors': resource.authors[:4],
        'author_count': len(resource.authors),
        'publisher': resource.publisher,
        'publication_year': resource.publication_year,
        'category': resource.category,
        'category_label': CATEGORY_LABELS.get(resource.category, resource.category),
        'format': resource.resource_format,
        'access_status': resource.access_status,
        'access_label': ACCESS_LABELS.get(resource.access_status, ''),
        'licence': resource.licence,
        'subjects': _subjects(resource),
        'exams': resource.exam_list(),
        'cover_url': resource.cover_url,
        'snippet': (description[:240] + ('…' if len(description) > 240 else '')) if description else '',
        'source_name': resource.source.name if resource.source_id else '',
        'has_file': resource.has_hosted_file,
        'downloadable': _downloadable(resource),
        'is_featured': resource.is_featured,
    }


def _citations(r) -> dict:
    authors = r.authors or []
    year = r.publication_year or 'n.d.'
    link = f'https://doi.org/{r.doi}' if r.doi else r.source_url
    apa_authors = ', '.join(authors[:7]) + (' et al.' if len(authors) > 7 else '')
    van_authors = ', '.join(authors[:6]) + (', et al' if len(authors) > 6 else '')
    apa = f"{apa_authors + ' ' if apa_authors else ''}({year}). {r.title}. {r.publisher + '. ' if r.publisher else ''}{link}"
    vancouver = (f"{van_authors + '. ' if van_authors else ''}{r.title}. {r.publisher + '; ' if r.publisher else ''}"
                 f"{year}.{' doi:' + r.doi if r.doi else ' Available from: ' + r.source_url}")
    key = slugify((authors[0].split()[0] if authors else 'item') + str(r.publication_year or ''))[:30] or 'item'
    bib_type = 'book' if r.category in ('book', 'chapter') else 'article'
    bibtex = (f"@{bib_type}{{{key},\n  title = {{{r.title}}},\n"
              + (f"  author = {{{' and '.join(authors)}}},\n" if authors else '')
              + (f"  year = {{{r.publication_year}}},\n" if r.publication_year else '')
              + (f"  publisher = {{{r.publisher}}},\n" if r.publisher else '')
              + (f"  doi = {{{r.doi}}},\n" if r.doi else '')
              + f"  url = {{{r.source_url}}}\n}}")
    return {'apa': apa, 'vancouver': vancouver, 'bibtex': bibtex}


def _related(r, limit=6) -> list:
    subjects = r.subject_list()
    if not subjects:
        return []
    query = Q()
    for slug in subjects[:2]:
        query |= Q(subject_slugs__contains=f',{slug},')
    rows = (LibraryResource.objects.filter(status='published').filter(query).exclude(pk=r.pk)
            .select_related('source')
            .annotate(same_kind=Case(When(category=r.category, then=Value(0)), default=Value(1),
                                     output_field=IntegerField()))
            .order_by('same_kind', '-is_featured', '-publication_year', '-id')[:limit])
    return [card(x) for x in rows]


def detail(r, request) -> dict:
    data = card(r)
    data.update({
        'authors': r.authors,
        'description': r.description,
        'table_of_contents': r.table_of_contents,
        'language': r.language,
        'academic_level': r.academic_level,
        'licence_url': r.licence_url,
        'attribution': r.attribution,
        'licence_verified': r.licence_verified,
        'metadata_origin': r.metadata_origin,
        'source': {'name': r.source.name, 'homepage': r.source.homepage, 'terms_url': r.source.terms_url},
        'source_url': r.source_url,
        # A download link only where the licence allows redistribution (our copy, or the source's file).
        'download_url': (r.download_url if _downloadable(r) and not r.has_hosted_file else ''),
        # The source's own PDF for any open record (a link to the source, never our copy).
        'source_pdf_url': r.download_url if r.access_status in OPEN_AT_SOURCE else '',
        'indexable': indexable(r),
        'file': ({'size': r.file_size, 'pages': r.page_count, 'mime': r.file_mime} if r.has_hosted_file else None),
        'doi': r.doi, 'isbn': r.isbn, 'pmid': r.pmid, 'pmcid': r.pmcid,
        'keywords': r.keywords,
        'citation': _citations(r),
        'ai_summary': r.ai_summary,
        'ai_summary_allowed': _summary_allowed(r),
        'related': _related(r),
        'created_at': r.created_at.isoformat(),
    })
    user = getattr(request, 'user', None)
    if user is not None and user.is_authenticated:
        progress = LibraryReadingProgress.objects.filter(user=user, resource=r).first()
        data['viewer'] = {
            'bookmarked': LibraryBookmark.objects.filter(user=user, resource=r).exists(),
            'collections': list(LibraryCollectionItem.objects.filter(collection__user=user, resource=r)
                                .values_list('collection_id', flat=True)),
            'progress': ({'last_page': progress.last_page, 'page_count': progress.page_count}
                         if progress else None),
            'notes': LibraryNote.objects.filter(user=user, resource=r).count(),
        }
    return data


# --------------------------------------------------------------------------------------------------- filtering
def _int(value, default=None, lo=None, hi=None):
    try:
        number = int(value)
    except (TypeError, ValueError):
        return default
    if lo is not None and number < lo:
        number = lo
    if hi is not None and number > hi:
        number = hi
    return number


def filtered(params, base=None):
    qs = base if base is not None else LibraryResource.objects.filter(status='published')
    q = (params.get('q') or '').strip()[:200]
    terms = [t for t in q.lower().split() if len(t) > 1][:8]
    for term in terms:
        qs = qs.filter(search_text__contains=term)
    lists = {
        'category': (LibraryResource.CATEGORY_CHOICES, 'category__in'),
        'access': (LibraryResource.ACCESS_CHOICES, 'access_status__in'),
        'format': (LibraryResource.FORMAT_CHOICES, 'resource_format__in'),
        'level': (LibraryResource.LEVEL_CHOICES, 'academic_level__in'),
    }
    for param, (choices, lookup) in lists.items():
        allowed = {c for c, _ in choices}
        wanted = [v for v in (params.get(param) or '').split(',') if v in allowed]
        if wanted:
            qs = qs.filter(**{lookup: wanted})
    subject = params.get('subject')
    if subject in taxonomy.SUBJECTS:
        qs = qs.filter(subject_slugs__contains=f',{subject},')
    exam = (params.get('exam') or '').strip()
    if exam and exam.replace('_', '').isalnum():
        qs = qs.filter(exam_keys__contains=f',{exam},')
    language = (params.get('language') or '').strip()
    if language and language.isalpha():
        qs = qs.filter(language=language[:10])
    year_from, year_to = _int(params.get('year_from')), _int(params.get('year_to'))
    if year_from:
        qs = qs.filter(publication_year__gte=year_from)
    if year_to:
        qs = qs.filter(publication_year__lte=year_to)
    author = (params.get('author') or '').strip().lower()[:100]
    if author:
        qs = qs.filter(search_text__contains=author)  # search_text holds the authors (JSON lookups differ by DB)
    publisher = (params.get('publisher') or '').strip()[:100]
    if publisher:
        qs = qs.filter(publisher__icontains=publisher)
    if (params.get('downloadable') or '') in ('1', 'true'):
        qs = qs.filter(access_status__in=LibraryResource.ACCESS_HOSTABLE).filter(~Q(file='') | ~Q(download_url=''))
    source = (params.get('source') or '').strip()
    if source:
        qs = qs.filter(source__key=source[:40])
    return qs, q, terms


def ordered(qs, sort, q, terms):
    sort = sort if sort in SORTS else 'relevance'
    if sort == 'recent':
        return qs.order_by('-created_at', '-id')
    if sort == 'year':
        return qs.order_by(F('publication_year').desc(nulls_last=True), '-id')
    if sort == 'title':
        return qs.order_by('title', 'id')
    if sort == 'popular':
        return qs.order_by('-view_count', '-id')
    if q:
        whens = [When(title__icontains=q, then=Value(0))]
        if terms:
            title_all = Q()
            for term in terms:
                title_all &= Q(title__icontains=term)
            whens.append(When(title_all, then=Value(1)))
        qs = qs.annotate(rank=Case(*whens, default=Value(2), output_field=IntegerField()))
        return qs.order_by('rank', '-is_featured', F('publication_year').desc(nulls_last=True), '-id')
    return qs.order_by('-is_featured', F('publication_year').desc(nulls_last=True), '-id')


def facet_counts(qs) -> dict:
    rows = list(qs.values_list('category', 'access_status', 'resource_format', 'subject_slugs', 'publication_year',
                               'language')[:60000])
    subjects = Counter(s for row in rows for s in taxonomy.from_tags(row[3]))
    decades = Counter(f'{(row[4] // 10) * 10}s' for row in rows if row[4])
    return {
        'total': len(rows),
        'category': [{'value': k, 'label': CATEGORY_LABELS.get(k, k), 'count': v}
                     for k, v in Counter(r[0] for r in rows).most_common()],
        'access': [{'value': k, 'label': ACCESS_LABELS.get(k, k), 'count': v}
                   for k, v in Counter(r[1] for r in rows).most_common()],
        'format': [{'value': k, 'label': FORMAT_LABELS.get(k, k), 'count': v}
                   for k, v in Counter(r[2] for r in rows).most_common()],
        'subject': [{'value': k, 'label': taxonomy.SUBJECTS[k][0], 'count': v}
                    for k, v in subjects.most_common() if k in taxonomy.SUBJECTS],
        'language': [{'value': k, 'count': v} for k, v in Counter(r[5] for r in rows).most_common()],
        'decade': [{'value': k, 'count': v} for k, v in sorted(decades.items(), reverse=True)],
    }


# --------------------------------------------------------------------------------------------------- public
class LibraryResourceListView(APIView):
    """GET /api/library/resources/?q=&category=&subject=&exam=&format=&access=&level=&language=&year_from=&year_to=
    &author=&publisher=&downloadable=1&sort=relevance|recent|year|title|popular&page=&page_size="""
    permission_classes = [permissions.AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = 'library'

    def get(self, request):
        qs, q, terms = filtered(request.query_params)
        qs = ordered(qs.select_related('source'), request.query_params.get('sort'), q, terms)
        page_size = _int(request.query_params.get('page_size'), 24, 1, MAX_PAGE_SIZE)
        page = _int(request.query_params.get('page'), 1, 1, 10_000)
        total = qs.count()
        rows = qs[(page - 1) * page_size: page * page_size]
        return Response({'count': total, 'page': page, 'page_size': page_size,
                         'pages': (total + page_size - 1) // page_size, 'results': [card(r) for r in rows]})


class LibraryFacetsView(APIView):
    """GET /api/library/facets/ with the list filters: counts per category, access, format, subject, decade."""
    permission_classes = [permissions.AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = 'library'

    def get(self, request):
        qs, _, _ = filtered(request.query_params)
        return Response(facet_counts(qs))


class LibraryResourceDetailView(APIView):
    permission_classes = [permissions.AllowAny]

    def get(self, request, pk):
        resource = get_object_or_404(LibraryResource.objects.select_related('source'), pk=pk)
        user = getattr(request, 'user', None)
        is_staff = bool(user and user.is_authenticated and (user.is_staff or getattr(user, 'is_admin', False)))
        if resource.status != 'published' and not is_staff:
            raise Http404
        if user is not None and user.is_authenticated:
            progress, created = LibraryReadingProgress.objects.get_or_create(user=user, resource=resource)
            LibraryReadingProgress.objects.filter(pk=progress.pk).update(opened_count=F('opened_count') + 1,
                                                                         last_opened_at=timezone.now())
        return Response(detail(resource, request))


class LibraryViewPingView(APIView):
    """POST /api/library/resources/<id>/view/: one reader opened the page (sent once per browser session by the
    page itself, so server renders and the site's own data fetches never count as readers)."""
    permission_classes = [permissions.AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = 'library'

    def post(self, request, pk):
        LibraryResource.objects.filter(pk=pk, status='published').update(view_count=F('view_count') + 1)
        return Response(status=status.HTTP_204_NO_CONTENT)


class LibrarySitemapView(APIView):
    """GET /api/library/sitemap/: the indexable records (id, title, updated_at) for the site map."""
    permission_classes = [permissions.AllowAny]

    def get(self, request):
        data = cache.get('library:sitemap:v1')
        if data is None:
            rows = (LibraryResource.objects.filter(status='published').filter(indexable_q())
                    .order_by('-updated_at').values('id', 'title', 'updated_at')[:20000])
            data = [{'id': r['id'], 'title': r['title'][:120], 'updated_at': r['updated_at'].isoformat()}
                    for r in rows]
            cache.set('library:sitemap:v1', data, 3600)
        return Response({'results': data})


class LibraryHomeView(APIView):
    """GET /api/library/home/: the discovery page's sections (cached five minutes)."""
    permission_classes = [permissions.AllowAny]

    def get(self, request):
        data = cache.get(HOME_CACHE_KEY)
        if data is None:
            data = build_home()
            cache.set(HOME_CACHE_KEY, data, 300)
        return Response(data)


def build_home() -> dict:
    published = LibraryResource.objects.filter(status='published').select_related('source')

    def section(qs, n=8):
        return [card(r) for r in qs[:n]]

    newest = F('publication_year').desc(nulls_last=True)
    featured = published.filter(is_featured=True).order_by(newest, '-id')
    if not featured.exists():
        featured = published.filter(category__in=('book', 'guideline'),
                                    access_status__in=('download', 'public_domain', 'open_access')
                                    ).order_by(newest, '-id')
    facets = facet_counts(published)
    return {
        'totals': {
            'resources': facets['total'],
            'by_category': {f['value']: f['count'] for f in facets['category']},
            'by_access': {f['value']: f['count'] for f in facets['access']},
            'hosted_files': published.exclude(file='').count(),
        },
        'featured': section(featured, 8),
        'recent': section(published.order_by('-created_at', '-id'), 12),
        'popular': section(published.filter(view_count__gt=0).order_by('-view_count', '-id'), 8),
        'books': section(published.filter(category__in=('book', 'chapter')).order_by(newest, '-id')),
        'guidelines': section(published.filter(category='guideline').order_by(newest, '-id')),
        'reviews': section(published.filter(category='review').order_by(newest, '-id')),
        'nursing': section(published.filter(subject_slugs__contains=',nursing,').order_by(newest, '-id')),
        'cms': section(published.filter(exam_keys__contains=',cms,', category__in=('guideline', 'review', 'book'))
                       .order_by(newest, '-id')),
        'research': section(published.filter(subject_slugs__contains=',research-methods,').order_by(newest, '-id')),
        'subjects': facets['subject'],
        'categories': facets['category'],
        'sources': [{'key': s.key, 'name': s.name, 'homepage': s.homepage, 'count': s.n}
                    for s in LibrarySource.objects.annotate(
                        n=Count('resources', filter=Q(resources__status='published'))).filter(n__gt=0).order_by('-n')],
    }


class LibraryFileView(APIView):
    """GET /api/library/resources/<id>/file/ (?download=1): a hosted file, only where the licence allows it."""
    permission_classes = [permissions.AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = 'library_file'

    def get(self, request, pk):
        r = get_object_or_404(LibraryResource, pk=pk, status='published')
        if not r.has_hosted_file:
            raise Http404
        try:
            handle = r.file.open('rb')
        except (FileNotFoundError, OSError):
            raise Http404
        filename = (slugify(r.title)[:80] or f'resource-{r.pk}') + '.pdf'
        response = FileResponse(handle, content_type=r.file_mime or 'application/pdf',
                                as_attachment=request.query_params.get('download') == '1', filename=filename)
        response['Cache-Control'] = 'public, max-age=86400'
        response['X-Content-Type-Options'] = 'nosniff'
        return response


# --------------------------------------------------------------------------------------------------- personal
def _published(pk):
    return get_object_or_404(LibraryResource.objects.select_related('source'), pk=pk, status='published')


class LibraryBookmarkView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request, pk):
        resource = _published(pk)
        _, created = LibraryBookmark.objects.get_or_create(user=request.user, resource=resource)
        return Response({'bookmarked': True}, status=status.HTTP_201_CREATED if created else status.HTTP_200_OK)

    def delete(self, request, pk):
        LibraryBookmark.objects.filter(user=request.user, resource_id=pk).delete()
        return Response({'bookmarked': False})


class LibraryProgressView(APIView):
    """POST {page, page_count}: the reader's last page (hosted files)."""
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request, pk):
        resource = _published(pk)
        page = _int(request.data.get('page'), None, 1, 100_000)
        pages = _int(request.data.get('page_count'), None, 1, 100_000)
        progress, _ = LibraryReadingProgress.objects.get_or_create(user=request.user, resource=resource)
        if page:
            progress.last_page = min(page, pages) if pages else page
        if pages:
            progress.page_count = pages
        progress.save()
        return Response({'last_page': progress.last_page, 'page_count': progress.page_count})


class LibraryNotesView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request, pk):
        notes = LibraryNote.objects.filter(user=request.user, resource_id=pk)
        return Response([{'id': n.pk, 'page': n.page, 'text': n.text, 'updated_at': n.updated_at.isoformat()}
                         for n in notes])

    def post(self, request, pk):
        resource = _published(pk)
        text = str(request.data.get('text') or '').strip()[:5000]
        if not text:
            return Response({'error': 'Write a note first.'}, status=status.HTTP_400_BAD_REQUEST)
        note = LibraryNote.objects.create(user=request.user, resource=resource, text=text,
                                          page=_int(request.data.get('page'), None, 1, 100_000))
        return Response({'id': note.pk, 'page': note.page, 'text': note.text,
                         'updated_at': note.updated_at.isoformat()}, status=status.HTTP_201_CREATED)


class LibraryNoteDetailView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def patch(self, request, pk):
        note = get_object_or_404(LibraryNote, pk=pk, user=request.user)
        text = str(request.data.get('text') or '').strip()[:5000]
        if not text:
            return Response({'error': 'Write a note first.'}, status=status.HTTP_400_BAD_REQUEST)
        note.text = text
        note.save(update_fields=['text', 'updated_at'])
        return Response({'id': note.pk, 'page': note.page, 'text': note.text})

    def delete(self, request, pk):
        get_object_or_404(LibraryNote, pk=pk, user=request.user).delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


def _collection_json(c) -> dict:
    return {'id': c.pk, 'name': c.name, 'description': c.description, 'count': getattr(c, 'n', None),
            'updated_at': c.updated_at.isoformat()}


class LibraryMeView(APIView):
    """GET /api/library/me/: bookmarks, collections and reading history (newest first)."""
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        from django.db.models import Count
        user = request.user
        bookmarks = (LibraryBookmark.objects.filter(user=user, resource__status='published')
                     .select_related('resource__source')[:200])
        history = (LibraryReadingProgress.objects.filter(user=user, resource__status='published')
                   .select_related('resource__source').order_by('-last_opened_at')[:50])
        collections = LibraryCollection.objects.filter(user=user).annotate(n=Count('items'))
        return Response({
            'bookmarks': [card(b.resource) for b in bookmarks],
            'history': [{**card(p.resource), 'last_page': p.last_page, 'page_count': p.page_count,
                         'last_opened_at': p.last_opened_at.isoformat()} for p in history],
            'collections': [_collection_json(c) for c in collections],
        })


class LibraryCollectionsView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        from django.db.models import Count
        rows = LibraryCollection.objects.filter(user=request.user).annotate(n=Count('items'))
        return Response([_collection_json(c) for c in rows])

    def post(self, request):
        name = str(request.data.get('name') or '').strip()[:100]
        if not name:
            return Response({'error': 'Give the collection a name.'}, status=status.HTTP_400_BAD_REQUEST)
        if LibraryCollection.objects.filter(user=request.user).count() >= 100:
            return Response({'error': 'You can keep up to 100 collections.'}, status=status.HTTP_400_BAD_REQUEST)
        try:
            with transaction.atomic():
                c = LibraryCollection.objects.create(user=request.user, name=name,
                                                     description=str(request.data.get('description') or '')[:300])
        except IntegrityError:
            return Response({'error': 'You already have a collection with this name.'},
                            status=status.HTTP_400_BAD_REQUEST)
        c.n = 0
        return Response(_collection_json(c), status=status.HTTP_201_CREATED)


class LibraryCollectionDetailView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request, pk):
        c = get_object_or_404(LibraryCollection, pk=pk, user=request.user)
        items = c.items.filter(resource__status='published').select_related('resource__source')
        c.n = items.count()
        return Response({**_collection_json(c), 'items': [card(i.resource) for i in items]})

    def patch(self, request, pk):
        c = get_object_or_404(LibraryCollection, pk=pk, user=request.user)
        if 'name' in request.data:
            name = str(request.data.get('name') or '').strip()[:100]
            if not name:
                return Response({'error': 'Give the collection a name.'}, status=status.HTTP_400_BAD_REQUEST)
            c.name = name
        if 'description' in request.data:
            c.description = str(request.data.get('description') or '')[:300]
        try:
            with transaction.atomic():
                c.save()
        except IntegrityError:
            return Response({'error': 'You already have a collection with this name.'},
                            status=status.HTTP_400_BAD_REQUEST)
        return Response(_collection_json(c))

    def delete(self, request, pk):
        get_object_or_404(LibraryCollection, pk=pk, user=request.user).delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


class LibraryCollectionItemsView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request, pk):
        c = get_object_or_404(LibraryCollection, pk=pk, user=request.user)
        resource = _published(_int(request.data.get('resource'), 0))
        if c.items.count() >= 1000:
            return Response({'error': 'A collection holds up to 1,000 items.'}, status=status.HTTP_400_BAD_REQUEST)
        _, created = LibraryCollectionItem.objects.get_or_create(collection=c, resource=resource)
        LibraryCollection.objects.filter(pk=c.pk).update(updated_at=timezone.now())
        return Response({'added': True}, status=status.HTTP_201_CREATED if created else status.HTTP_200_OK)


class LibraryCollectionItemView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def delete(self, request, pk, resource_id):
        c = get_object_or_404(LibraryCollection, pk=pk, user=request.user)
        c.items.filter(resource_id=resource_id).delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


# --------------------------------------------------------------------------------------------------- AI summary
def _summary_allowed(r) -> bool:
    """Only the record's own abstract, and only where its licence allows reuse."""
    return bool(r.description) and r.access_status in LibraryResource.ACCESS_HOSTABLE


def _offline_summary(r) -> str:
    import re
    sentences = re.split(r'(?<=[.!?])\s+', r.description)
    return ' '.join(sentences[:3]).strip()


class LibrarySummaryView(APIView):
    """POST /api/library/resources/<id>/summary/: an AI summary of the record's abstract, grounded in it and cited;
    made once per record and shared (later requests are free). 1 AI token for the first request."""
    permission_classes = [permissions.IsAuthenticated]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = 'ai_tutor'

    def post(self, request, pk):
        from ai_engine.offline import ai_offline_mode
        r = _published(pk)
        if not _summary_allowed(r):
            return Response({'code': 'summary_not_allowed',
                             'error': 'A summary is only made from an abstract we may reuse.'},
                            status=status.HTTP_400_BAD_REQUEST)
        citation = _citations(r)['vancouver']
        if r.ai_summary:
            return Response({'summary': r.ai_summary, 'citation': citation, 'charged': False, 'ai_generated': True})
        if ai_offline_mode():
            return Response({'summary': _offline_summary(r), 'citation': citation, 'charged': False,
                             'ai_generated': False, 'offline': True})
        from ai_engine.services import AIService, AIUnavailable
        from ai_engine.views import _ai_unavailable_response, _charge_ai_call, _refund_ai_call
        denied = _charge_ai_call(request, amount=1, freemium=False)
        if denied is not None:
            return denied
        prompt = (
            'Summarise the following abstract for a medical student preparing for exams. Use ONLY the text given; '
            'do not add facts. Give 4 to 6 short bullet points, then one line starting "Why it matters:". '
            'Do not invent numbers or citations.\n\n'
            f'Title: {r.title}\nAuthors: {", ".join(r.authors[:6])}\nYear: {r.publication_year or "n.d."}\n'
            f'Abstract:\n{r.description[:5000]}'
        )
        try:
            text = AIService()._call_ai(prompt, system='You write accurate, concise study summaries grounded only '
                                                        'in the text you are given.', temperature=0.2,
                                        max_tokens=600).strip()
        except AIUnavailable as exc:
            _refund_ai_call(request, amount=1)
            if getattr(exc, 'offline', False):
                return Response({'summary': _offline_summary(r), 'citation': citation, 'charged': False,
                                 'ai_generated': False, 'offline': True})
            return _ai_unavailable_response()
        if not text:
            _refund_ai_call(request, amount=1)
            return _ai_unavailable_response()
        LibraryResource.objects.filter(pk=r.pk).update(ai_summary=text[:4000], ai_summary_at=timezone.now())
        return Response({'summary': text[:4000], 'citation': citation, 'charged': True, 'ai_generated': True})


# --------------------------------------------------------------------------------------------------- admin
def _run_json(run, with_logs=False) -> dict:
    data = {'id': run.pk, 'source': run.source.name, 'source_key': run.source.key, 'mode': run.mode,
            'status': run.status, 'counts': run.counts, 'error': run.error, 'params': run.params,
            'started_at': run.started_at.isoformat(),
            'finished_at': run.finished_at.isoformat() if run.finished_at else None}
    if with_logs:
        data['logs'] = [{'id': log.pk, 'record_id': log.record_id, 'outcome': log.outcome, 'message': log.message,
                         'resource': log.resource_id} for log in run.logs.all()[:500]]
    return data


class LibraryAdminStatsView(APIView):
    permission_classes = [IsControlTowerAdmin]

    def get(self, request):
        from django.db.models import Count
        all_rows = LibraryResource.objects.all()
        return Response({
            'total': all_rows.count(),
            'by_status': dict(Counter(all_rows.values_list('status', flat=True))),
            'by_access': dict(Counter(all_rows.values_list('access_status', flat=True))),
            'hosted_files': all_rows.exclude(file='').count(),
            'external_only': all_rows.exclude(access_status__in=LibraryResource.ACCESS_HOSTABLE).count(),
            'pending_verification': all_rows.filter(Q(access_status='unverified') | Q(status='pending')).count(),
            'licence_verified': all_rows.filter(licence_verified=True).count(),
            'broken_links': all_rows.filter(link_status='broken').count(),
            'sources': [{'id': s.pk, 'key': s.key, 'name': s.name, 'adapter': s.adapter, 'count': s.n,
                         'allow_file_hosting': s.allow_file_hosting, 'is_active': s.is_active,
                         'last_synced_at': s.last_synced_at.isoformat() if s.last_synced_at else None,
                         'terms_url': s.terms_url}
                        for s in LibrarySource.objects.annotate(n=Count('resources')).order_by('-n')],
            'duplicates_skipped': sum((r.counts or {}).get('duplicates', 0)
                                      for r in LibraryImportRun.objects.exclude(mode='seed')[:200]),
        })


class LibraryAdminRunsView(APIView):
    permission_classes = [IsControlTowerAdmin]

    def get(self, request):
        runs = LibraryImportRun.objects.select_related('source')[:100]
        return Response([_run_json(r) for r in runs])


class LibraryAdminRunDetailView(APIView):
    permission_classes = [IsControlTowerAdmin]

    def get(self, request, pk):
        run = get_object_or_404(LibraryImportRun.objects.select_related('source'), pk=pk)
        return Response(_run_json(run, with_logs=True))


class LibraryAdminRetryView(APIView):
    permission_classes = [IsControlTowerAdmin]

    def post(self, request, pk):
        run = get_object_or_404(LibraryImportRun, pk=pk)
        result = retry_failed(run, user=request.user)
        cache.delete(HOME_CACHE_KEY)
        return Response(_run_json(result['run']), status=status.HTTP_201_CREATED)


class LibraryAdminImportUrlView(APIView):
    """POST {url}: a pending record from the page's own metadata (editors check it before publishing)."""
    permission_classes = [IsControlTowerAdmin]

    def post(self, request):
        from .ingest import http as lib_http
        from .ingest import urlmeta
        url = str(request.data.get('url') or '').strip()[:1000]
        try:
            record = urlmeta.extract(url)
        except urlmeta.UnsafeURL as exc:
            return Response({'error': str(exc)}, status=status.HTTP_400_BAD_REQUEST)
        except lib_http.FetchError as exc:
            return Response({'error': f'Could not read the page ({exc}).'}, status=status.HTTP_400_BAD_REQUEST)
        source = ensure_source(urlmeta.SOURCE)
        result = import_records(source, [record], mode='url', params={'url': url}, user=request.user)
        run = result['run']
        created = run.logs.filter(outcome='created').first() if run else None
        return Response({'run': _run_json(run, with_logs=True),
                         'resource': card(created.resource) if created and created.resource else None,
                         'record': record}, status=status.HTTP_201_CREATED)


class LibraryAdminResourcesView(APIView):
    """GET: the review queue and any filtered list, including unpublished records (?status=pending)."""
    permission_classes = [IsControlTowerAdmin]

    def get(self, request):
        base = LibraryResource.objects.all()
        wanted = (request.query_params.get('status') or '').split(',')
        wanted = [s for s in wanted if s in dict(LibraryResource.STATUS_CHOICES)]
        if wanted:
            base = base.filter(status__in=wanted)
        if request.query_params.get('unverified') == '1':
            base = base.filter(access_status='unverified')
        qs, q, terms = filtered(request.query_params, base=base)
        qs = ordered(qs.select_related('source'), request.query_params.get('sort') or 'recent', q, terms)
        page_size = _int(request.query_params.get('page_size'), 50, 1, 200)
        page = _int(request.query_params.get('page'), 1, 1, 10_000)
        total = qs.count()
        rows = qs[(page - 1) * page_size: page * page_size]
        return Response({'count': total, 'results': [{**card(r), 'status': r.status, 'source_url': r.source_url,
                                                      'licence_verified': r.licence_verified,
                                                      'metadata_origin': r.metadata_origin} for r in rows]})


class LibraryAdminBulkView(APIView):
    """POST {ids, action}: publish, reject, verify_licence, feature, unfeature, mark_broken."""
    permission_classes = [IsControlTowerAdmin]
    ACTIONS = {
        'publish': {'status': 'published'},
        'reject': {'status': 'rejected'},
        'feature': {'is_featured': True},
        'unfeature': {'is_featured': False},
        'mark_broken': {'status': 'broken', 'link_status': 'broken'},
    }

    def post(self, request):
        ids = [i for i in (request.data.get('ids') or []) if isinstance(i, int)][:500]
        action = request.data.get('action')
        if not ids or (action not in self.ACTIONS and action != 'verify_licence'):
            return Response({'error': 'Choose records and an action.'}, status=status.HTTP_400_BAD_REQUEST)
        rows = LibraryResource.objects.filter(pk__in=ids)
        if action == 'verify_licence':
            updated = rows.update(licence_verified=True, licence_verified_at=timezone.now(), metadata_origin='human')
        else:
            updated = rows.update(**self.ACTIONS[action])
        cache.delete(HOME_CACHE_KEY)
        logger.info('library bulk %s on %s records by %s', action, updated, request.user.pk)
        return Response({'updated': updated})


class LibraryAdminSourceView(APIView):
    """PATCH {allow_file_hosting, is_active}: the owner's per-source switches."""
    permission_classes = [IsControlTowerAdmin]

    def patch(self, request, pk):
        source = get_object_or_404(LibrarySource, pk=pk)
        for field in ('allow_file_hosting', 'is_active'):
            if field in request.data:
                setattr(source, field, bool(request.data.get(field)))
        source.save(update_fields=['allow_file_hosting', 'is_active'])
        return Response({'id': source.pk, 'allow_file_hosting': source.allow_file_hosting,
                         'is_active': source.is_active})
