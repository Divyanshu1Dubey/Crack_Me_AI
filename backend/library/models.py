"""The digital library: books, papers, guidelines and study material from legitimate open sources
(docs/strategy/library/), each with its provenance and what its licence lets students do with it.

Only metadata and links are stored for most records. A file is hosted here only when its licence allows
redistribution (ACCESS_HOSTABLE) and the owner allows hosting for its source (LibrarySource.allow_file_hosting).
Nothing is invented: a field the source does not give stays empty.
"""
from django.conf import settings
from django.db import models


class LibrarySource(models.Model):
    """Where records come from: an official API, a bulk catalogue or a curated list (library/ingest/)."""
    key = models.SlugField(max_length=40, unique=True)
    name = models.CharField(max_length=200)
    homepage = models.URLField(blank=True)
    terms_url = models.URLField(blank=True)
    terms_summary = models.TextField(blank=True, help_text='What the source allows: reuse, redistribution, attribution.')
    adapter = models.CharField(max_length=30, help_text='library.ingest adapter that reads this source')
    is_active = models.BooleanField(default=True)
    allow_file_hosting = models.BooleanField(
        default=False, help_text='Owner switch: copy redistributable files of this source to our storage.')
    last_synced_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['name']

    def __str__(self):
        return self.name


class LibraryResource(models.Model):
    CATEGORY_CHOICES = [
        ('book', 'Book or textbook'),
        ('chapter', 'Book chapter'),
        ('article', 'Research article'),
        ('review', 'Review or systematic review'),
        ('guideline', 'Guideline or official publication'),
        ('study_material', 'Study material'),
        ('syllabus', 'Syllabus or exam document'),
        ('web', 'Educational web resource'),
    ]
    FORMAT_CHOICES = [('pdf', 'PDF'), ('epub', 'EPUB'), ('html', 'Web page'), ('link', 'External link')]
    # What the licence lets students do. Never claim more than the source states.
    ACCESS_CHOICES = [
        ('download', 'Free to download and share'),          # CC BY, CC BY-SA, CC BY-ND
        ('public_domain', 'Public domain'),                    # CC0, public domain mark
        ('open_access', 'Open access with conditions'),        # any non-commercial licence: read at the source
        ('external', 'Free to read on the source site'),       # free online, no reuse licence
        ('metadata', 'Details and link only'),                 # copyrighted: we keep the record and the link
        ('unverified', 'Licence not verified'),
    ]
    ACCESS_HOSTABLE = ('download', 'public_domain')
    LEVEL_CHOICES = [('ug', 'Undergraduate (MBBS)'), ('pg', 'Postgraduate'), ('nursing', 'Nursing'),
                     ('research', 'Research'), ('general', 'General')]
    STATUS_CHOICES = [('published', 'Published'), ('pending', 'Pending review'), ('rejected', 'Rejected'),
                      ('broken', 'Broken link')]
    ORIGIN_CHOICES = [('source', 'From the source catalogue'), ('extracted', 'Extracted from the page'),
                      ('human', 'Checked by an editor')]

    title = models.CharField(max_length=500)
    subtitle = models.CharField(max_length=300, blank=True)
    authors = models.JSONField(default=list, blank=True)
    publisher = models.CharField(max_length=300, blank=True)
    publication_year = models.PositiveSmallIntegerField(null=True, blank=True)
    language = models.CharField(max_length=10, default='en')
    description = models.TextField(blank=True)
    table_of_contents = models.JSONField(default=list, blank=True)
    category = models.CharField(max_length=20, choices=CATEGORY_CHOICES)
    resource_format = models.CharField(max_length=10, choices=FORMAT_CHOICES, default='link')
    academic_level = models.CharField(max_length=10, choices=LEVEL_CHOICES, blank=True)

    access_status = models.CharField(max_length=15, choices=ACCESS_CHOICES, default='unverified')
    licence = models.CharField(max_length=120, blank=True)
    licence_url = models.URLField(max_length=500, blank=True)
    attribution = models.TextField(blank=True)
    licence_verified = models.BooleanField(default=False, help_text='An editor checked the licence at the source.')
    licence_verified_at = models.DateTimeField(null=True, blank=True)

    source = models.ForeignKey(LibrarySource, on_delete=models.PROTECT, related_name='resources')
    source_record_id = models.CharField(max_length=200, blank=True)
    source_url = models.URLField(max_length=1000)
    download_url = models.URLField(max_length=1000, blank=True)
    cover_url = models.URLField(max_length=1000, blank=True)
    doi = models.CharField(max_length=200, blank=True, db_index=True)
    isbn = models.CharField(max_length=20, blank=True, db_index=True)
    pmid = models.CharField(max_length=20, blank=True)
    pmcid = models.CharField(max_length=20, blank=True)
    url_key = models.CharField(max_length=500, db_index=True)
    title_key = models.CharField(max_length=300, db_index=True)

    # ",anatomy,physiology," style lists: the same exact-match filter on SQLite and PostgreSQL.
    subject_slugs = models.CharField(max_length=300, blank=True, db_index=True)
    exam_keys = models.CharField(max_length=200, blank=True)
    keywords = models.JSONField(default=list, blank=True)
    search_text = models.TextField(blank=True)

    file = models.FileField(upload_to='library/', blank=True)
    file_size = models.BigIntegerField(null=True, blank=True)
    file_sha256 = models.CharField(max_length=64, blank=True, db_index=True)
    file_mime = models.CharField(max_length=60, blank=True)
    page_count = models.PositiveIntegerField(null=True, blank=True)

    # AI summary of the record's own abstract (only where the licence allows reuse), shared by every learner and
    # always shown as AI-generated with the source's citation.
    ai_summary = models.TextField(blank=True)
    ai_summary_at = models.DateTimeField(null=True, blank=True)

    status = models.CharField(max_length=10, choices=STATUS_CHOICES, default='published', db_index=True)
    metadata_origin = models.CharField(max_length=10, choices=ORIGIN_CHOICES, default='source')
    is_featured = models.BooleanField(default=False)
    view_count = models.PositiveIntegerField(default=0, help_text='Real detail-page views (never seeded).')
    link_status = models.CharField(max_length=10, default='unknown')
    link_checked_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['-created_at', '-id']
        indexes = [
            models.Index(fields=['status', 'category']),
            models.Index(fields=['status', 'access_status']),
            models.Index(fields=['publication_year']),
        ]
        constraints = [
            models.UniqueConstraint(fields=['source', 'source_record_id'], condition=~models.Q(source_record_id=''),
                                    name='library_unique_source_record'),
        ]

    def __str__(self):
        return self.title[:80]

    @property
    def hostable(self):
        return self.access_status in self.ACCESS_HOSTABLE

    @property
    def has_hosted_file(self):
        return bool(self.file) and self.hostable

    def subject_list(self):
        return [s for s in self.subject_slugs.split(',') if s]

    def exam_list(self):
        return [e for e in self.exam_keys.split(',') if e]


class LibraryImportRun(models.Model):
    """One import: an API sync, a bundled seed load, a URL import or a retry, with counts and a log."""
    MODE_CHOICES = [('sync', 'API sync'), ('seed', 'Bundled seed'), ('url', 'URL import'), ('retry', 'Retry')]
    STATUS_CHOICES = [('running', 'Running'), ('succeeded', 'Succeeded'), ('partial', 'Finished with errors'),
                      ('failed', 'Failed')]
    source = models.ForeignKey(LibrarySource, on_delete=models.CASCADE, related_name='runs')
    mode = models.CharField(max_length=10, choices=MODE_CHOICES)
    params = models.JSONField(default=dict, blank=True)
    status = models.CharField(max_length=10, choices=STATUS_CHOICES, default='running')
    counts = models.JSONField(default=dict, blank=True)
    error = models.TextField(blank=True)
    triggered_by = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL)
    started_at = models.DateTimeField(auto_now_add=True)
    finished_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ['-started_at']


class LibraryImportLog(models.Model):
    OUTCOME_CHOICES = [('created', 'Created'), ('updated', 'Updated'), ('duplicate', 'Duplicate'),
                       ('skipped', 'Skipped'), ('failed', 'Failed')]
    run = models.ForeignKey(LibraryImportRun, on_delete=models.CASCADE, related_name='logs')
    record_id = models.CharField(max_length=200, blank=True)
    outcome = models.CharField(max_length=10, choices=OUTCOME_CHOICES)
    message = models.CharField(max_length=500, blank=True)
    resource = models.ForeignKey(LibraryResource, null=True, blank=True, on_delete=models.SET_NULL)
    payload = models.JSONField(null=True, blank=True, help_text='The normalised record, kept for failed items (retry).')
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['id']
        indexes = [models.Index(fields=['run', 'outcome'])]


class LibraryBookmark(models.Model):
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='library_bookmarks')
    resource = models.ForeignKey(LibraryResource, on_delete=models.CASCADE, related_name='bookmarks')
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-created_at']
        constraints = [models.UniqueConstraint(fields=['user', 'resource'], name='library_bookmark_once')]


class LibraryCollection(models.Model):
    """A learner's own shelf ("CMS preparation", "Read later"). Always private."""
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='library_collections')
    name = models.CharField(max_length=100)
    description = models.CharField(max_length=300, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['-updated_at']
        constraints = [models.UniqueConstraint(fields=['user', 'name'], name='library_collection_name_once')]


class LibraryCollectionItem(models.Model):
    collection = models.ForeignKey(LibraryCollection, on_delete=models.CASCADE, related_name='items')
    resource = models.ForeignKey(LibraryResource, on_delete=models.CASCADE, related_name='collection_items')
    added_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-added_at']
        constraints = [models.UniqueConstraint(fields=['collection', 'resource'], name='library_collection_item_once')]


class LibraryReadingProgress(models.Model):
    """Reading history: when a learner last opened a resource and, for hosted files, the page they reached."""
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='library_progress')
    resource = models.ForeignKey(LibraryResource, on_delete=models.CASCADE, related_name='progress')
    last_page = models.PositiveIntegerField(null=True, blank=True)
    page_count = models.PositiveIntegerField(null=True, blank=True)
    opened_count = models.PositiveIntegerField(default=0)
    last_opened_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['-last_opened_at']
        constraints = [models.UniqueConstraint(fields=['user', 'resource'], name='library_progress_once')]


class LibraryNote(models.Model):
    """A learner's private note on a resource, optionally on one page."""
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='library_notes')
    resource = models.ForeignKey(LibraryResource, on_delete=models.CASCADE, related_name='notes')
    page = models.PositiveIntegerField(null=True, blank=True)
    text = models.TextField()
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['page', 'created_at']
