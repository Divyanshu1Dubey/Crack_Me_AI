from django.contrib import admin
from django.utils import timezone

from .models import OfficialSource


@admin.register(OfficialSource)
class OfficialSourceAdmin(admin.ModelAdmin):
    """Official recruitment pages watched by ``manage.py check_job_sources``. A changed page shows "needs review"
    until an admin reads it and marks it reviewed; listings are still added and verified by hand (/admin/jobs)."""

    list_display = ('name', 'url', 'is_active', 'last_checked_at', 'last_status', 'changed_at', 'reviewed_at', 'review_needed')
    list_filter = ('is_active',)
    search_fields = ('name', 'url')
    readonly_fields = ('content_hash', 'links', 'new_links', 'last_checked_at', 'last_status', 'changed_at', 'created_at')
    actions = ('mark_reviewed',)

    @admin.display(boolean=True, description='Needs review')
    def review_needed(self, obj):
        return obj.needs_review

    @admin.action(description='Mark as reviewed (I read the page)')
    def mark_reviewed(self, request, queryset):
        updated = queryset.update(reviewed_at=timezone.now())
        self.message_user(request, f'{updated} source(s) marked reviewed.')
