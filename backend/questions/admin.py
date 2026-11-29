from django.contrib import admin

from .models import Subject, Topic, Question, QuestionBookmark, Discussion, DiscussionReport, UserBlock





@admin.register(Subject)

class SubjectAdmin(admin.ModelAdmin):

    list_display = ['name', 'code', 'paper']

    list_filter = ['paper']





@admin.register(Topic)

class TopicAdmin(admin.ModelAdmin):

    list_display = ['name', 'subject', 'importance']

    list_filter = ['subject', 'importance']

    search_fields = ['name']





@admin.action(description='Generate AI Cache for selected questions')
def generate_ai_cache(modeladmin, request, queryset):
    from django_q.tasks import async_task
    for q in queryset:
        async_task('questions.tasks.generate_ai_task', q.id)
    modeladmin.message_user(request, f"Queued AI generation for {queryset.count()} questions.")

@admin.action(description='Generate Video for selected questions')
def generate_video(modeladmin, request, queryset):
    from django_q.tasks import async_task
    for q in queryset:
        async_task('video_engine.tasks.generate_video_task', q.id)
    modeladmin.message_user(request, f"Queued video generation for {queryset.count()} questions.")


@admin.register(Question)
class QuestionAdmin(admin.ModelAdmin):
    list_display = ['id', 'year', 'subject', 'topic', 'difficulty', 'is_scholarship_eligible', 'needs_review']
    list_filter = ['year', 'subject', 'is_scholarship_eligible', 'is_controversial', 'needs_review', 'difficulty']
    search_fields = ['question_text', 'explanation']
    filter_horizontal = ['similar_questions']
    readonly_fields = ['created_at', 'updated_at', 'ai_generated_at', 'video_generated_at', 'video_version', 'video_error']
    actions = [generate_ai_cache, generate_video]

    fieldsets = (

        ('Question', {

            'fields': ('question_text', 'option_a', 'option_b', 'option_c', 'option_d', 'correct_answer')

        }),

        ('Classification', {

            'fields': ('year', 'subject', 'topic', 'difficulty', 'concept_tags', 'exam_source')

        }),

        ('Explanation', {

            'fields': ('explanation', 'concept_explanation', 'mnemonic')

        }),

        ('Textbook Reference', {

            'fields': ('book_name', 'chapter', 'page_number', 'reference_text')

        }),

        ('Relations', {

            'fields': ('similar_questions',)

        }),
        ('AI Video', {

            'fields': ('video_url', 'video_thumbnail', 'video_status', 'video_duration', 'video_generated_at', 'video_version', 'video_error')

        }),

        ('Meta', {

            'fields': ('is_active', 'is_scholarship_eligible', 'is_controversial', 'needs_review', 'times_asked', 'created_at', 'updated_at')

        }),

    )





@admin.register(QuestionBookmark)

class QuestionBookmarkAdmin(admin.ModelAdmin):

    list_display = ['user', 'question', 'created_at']


@admin.register(Discussion)
class DiscussionAdmin(admin.ModelAdmin):
    """Moderation of question discussion threads (pin / edit / delete)."""
    list_display = ['id', 'question', 'user', 'parent', 'is_pinned', 'is_hidden', 'upvotes', 'downvotes', 'created_at']
    list_filter = ['is_pinned', 'is_hidden', 'created_at']
    search_fields = ['text', 'user__username', 'user__email']
    raw_id_fields = ['question', 'user', 'parent']
    list_select_related = ['user', 'question']
    readonly_fields = ['upvotes', 'downvotes', 'created_at', 'updated_at']


@admin.register(DiscussionReport)
class DiscussionReportAdmin(admin.ModelAdmin):
    """Reports of discussion posts (Google Play's user-generated content policy). Review the open ones, then hide
    the post (it stays visible only to its author) or keep it (shown again; its open reports are closed, so new
    reports count from zero). Posts with DISCUSSION_REPORT_HIDE_AT open reports are already hidden."""
    list_display = ['id', 'post_excerpt', 'reason', 'status', 'post_hidden', 'created_at']
    list_filter = ['status', 'reason', 'created_at']
    search_fields = ['discussion__text', 'details']
    raw_id_fields = ['discussion', 'reporter']
    list_select_related = ['discussion']
    readonly_fields = ['discussion', 'reporter', 'reason', 'details', 'created_at']
    actions = ['hide_posts', 'keep_posts']

    @admin.display(description='Post')
    def post_excerpt(self, obj):
        return (obj.discussion.text or '')[:80]

    @admin.display(boolean=True, description='Hidden')
    def post_hidden(self, obj):
        return obj.discussion.is_hidden

    @admin.action(description='Hide the reported posts (visible only to their authors)')
    def hide_posts(self, request, queryset):
        ids = set(queryset.values_list('discussion_id', flat=True))
        Discussion.objects.filter(pk__in=ids).update(is_hidden=True)
        DiscussionReport.objects.filter(discussion_id__in=ids, status='open').update(status='removed')
        self.message_user(request, f'{len(ids)} post(s) hidden.')

    @admin.action(description='Keep the reported posts (show them again and close their reports)')
    def keep_posts(self, request, queryset):
        ids = set(queryset.values_list('discussion_id', flat=True))
        Discussion.objects.filter(pk__in=ids).update(is_hidden=False)
        DiscussionReport.objects.filter(discussion_id__in=ids, status='open').update(status='kept')
        self.message_user(request, f'{len(ids)} post(s) kept.')


@admin.register(UserBlock)
class UserBlockAdmin(admin.ModelAdmin):
    """Learners who blocked another learner's discussion posts (support questions only; learners manage them)."""
    list_display = ['id', 'blocker', 'blocked', 'created_at']
    raw_id_fields = ['blocker', 'blocked']
