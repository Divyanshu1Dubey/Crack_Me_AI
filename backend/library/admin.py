"""Django admin for the digital library: edit records, check licences, approve or reject, feature, and read the
import runs and their logs. An editor's save marks the record "checked by an editor" (metadata_origin human), so an
import never overwrites it and the site can tell source data from checked data."""
from django.contrib import admin
from django.core.cache import cache
from django.utils import timezone

from .models import (LibraryBookmark, LibraryCollection, LibraryImportLog, LibraryImportRun, LibraryNote,
                     LibraryResource, LibrarySource)
from .views import HOME_CACHE_KEY


@admin.register(LibrarySource)
class LibrarySourceAdmin(admin.ModelAdmin):
    list_display = ['name', 'key', 'adapter', 'is_active', 'allow_file_hosting', 'last_synced_at']
    list_editable = ['is_active', 'allow_file_hosting']
    readonly_fields = ['created_at', 'last_synced_at']


@admin.register(LibraryResource)
class LibraryResourceAdmin(admin.ModelAdmin):
    list_display = ['title', 'category', 'access_status', 'licence', 'licence_verified', 'status', 'source',
                    'publication_year', 'is_featured', 'view_count']
    list_filter = ['status', 'access_status', 'category', 'licence_verified', 'metadata_origin', 'source',
                   'is_featured', 'link_status']
    search_fields = ['title', 'doi', 'isbn', 'pmcid', 'source_record_id', 'search_text']
    readonly_fields = ['url_key', 'title_key', 'search_text', 'file_sha256', 'file_size', 'view_count',
                       'link_status', 'link_checked_at', 'created_at', 'updated_at', 'ai_summary_at']
    list_select_related = ['source']
    actions = ['publish', 'reject', 'verify_licence', 'feature', 'unfeature']

    def save_model(self, request, obj, form, change):
        if change and form.changed_data:
            obj.metadata_origin = 'human'
        super().save_model(request, obj, form, change)
        cache.delete(HOME_CACHE_KEY)

    def _bulk(self, request, queryset, message, **fields):
        updated = queryset.update(**fields)
        cache.delete(HOME_CACHE_KEY)
        self.message_user(request, f'{updated} record(s) {message}.')

    @admin.action(description='Publish')
    def publish(self, request, queryset):
        self._bulk(request, queryset, 'published', status='published')

    @admin.action(description='Reject (hide)')
    def reject(self, request, queryset):
        self._bulk(request, queryset, 'rejected', status='rejected')

    @admin.action(description='Mark the licence as checked at the source')
    def verify_licence(self, request, queryset):
        self._bulk(request, queryset, 'marked licence-checked', licence_verified=True,
                   licence_verified_at=timezone.now(), metadata_origin='human')

    @admin.action(description='Feature on the library home')
    def feature(self, request, queryset):
        self._bulk(request, queryset, 'featured', is_featured=True)

    @admin.action(description='Stop featuring')
    def unfeature(self, request, queryset):
        self._bulk(request, queryset, 'no longer featured', is_featured=False)


class LibraryImportLogInline(admin.TabularInline):
    model = LibraryImportLog
    extra = 0
    can_delete = False
    fields = ['record_id', 'outcome', 'message', 'resource']
    readonly_fields = fields
    max_num = 0


@admin.register(LibraryImportRun)
class LibraryImportRunAdmin(admin.ModelAdmin):
    list_display = ['id', 'source', 'mode', 'status', 'started_at', 'finished_at']
    list_filter = ['status', 'mode', 'source']
    readonly_fields = ['source', 'mode', 'params', 'status', 'counts', 'error', 'triggered_by', 'started_at',
                       'finished_at']
    inlines = [LibraryImportLogInline]


@admin.register(LibraryBookmark)
class LibraryBookmarkAdmin(admin.ModelAdmin):
    list_display = ['id', 'resource', 'created_at']
    raw_id_fields = ['user', 'resource']


@admin.register(LibraryCollection)
class LibraryCollectionAdmin(admin.ModelAdmin):
    """Learners' private shelves: listed for support only (names, no contents shown)."""
    list_display = ['id', 'name', 'created_at']
    raw_id_fields = ['user']


@admin.register(LibraryNote)
class LibraryNoteAdmin(admin.ModelAdmin):
    list_display = ['id', 'resource', 'page', 'created_at']
    raw_id_fields = ['user', 'resource']
    exclude = ['text']  # private notes are the learner's own
