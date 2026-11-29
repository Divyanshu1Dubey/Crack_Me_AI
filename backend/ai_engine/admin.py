"""Django admin for ai_engine: students' feedback on AI answers (Helpful / Report). Google Play's AI-generated
content policy asks apps to let users report offensive AI output; the reports are read here."""
from django.contrib import admin

from .models import AIFeedback


@admin.register(AIFeedback)
class AIFeedbackAdmin(admin.ModelAdmin):
    list_display = ['id', 'created_at', 'is_helpful', 'report_reason', 'query_excerpt']
    list_filter = ['is_helpful', 'created_at']
    search_fields = ['query', 'response_text', 'report_reason', 'comments']
    readonly_fields = ['user', 'message', 'query', 'response_text', 'is_helpful', 'report_reason', 'comments',
                       'created_at']

    @admin.display(description='Question')
    def query_excerpt(self, obj):
        return (obj.query or '')[:80]
