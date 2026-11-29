from django.urls import path, include
from django.http import HttpRequest, HttpResponse
from rest_framework.routers import DefaultRouter
from . import views
from .views_daily import DailyQuestionView

router = DefaultRouter()
router.register(r'subjects', views.SubjectViewSet)
router.register(r'topics', views.TopicViewSet)
router.register(r'feedback', views.QuestionFeedbackViewSet)
router.register(r'announcements', views.AnnouncementViewSet, basename='announcement')
router.register(r'exam-tracks', views.ExamTrackViewSet, basename='examtrack')
router.register(r'images', views.QuestionImageViewSet, basename='question-image')
# Admin TopicNote CRUD. The legacy `notes` prefix is shadowed for list /
# detail by the personal-notes paths below (only `notes/<pk>/generate/`
# reached it), so the admin pages use `topic-notes/library/`.
router.register(r'topic-notes/library', views.TopicNoteViewSet, basename='topic-note-library')
router.register(r'notes', views.TopicNoteViewSet, basename='topic-note')
router.register(r'', views.QuestionViewSet, basename='question')

# Explicit AI explanation endpoint.
# Some DRF 3.16 router variants don't route nested @action on an
# empty-prefix ViewSet, so this function-based wrapper guarantees
# /<pk>/generate-explanation/ always resolves.
def _generate_explanation(request: HttpRequest, pk: int) -> HttpResponse:
    view = views.QuestionViewSet.as_view({'post': 'generate_explanation'})
    return view(request, pk=pk)

# NOTE: Explicit paths must come BEFORE router.urls because the router's
# catch-all <pk>/ pattern would otherwise match paths like 'flashcards/'
urlpatterns = [
    # Flashcards (must be before router to avoid <pk> matching 'flashcards')
    path('flashcards/analytics/', views.FlashcardAnalyticsView.as_view(), name='flashcard-analytics'),
    path('flashcards/<int:pk>/review/', views.FlashcardReviewView.as_view(), name='flashcard-review'),
    path('flashcards/<int:pk>/', views.FlashcardDetailView.as_view(), name='flashcard-detail'),
    path('flashcards/', views.FlashcardListCreateView.as_view(), name='flashcard-list'),
    # Notes
    path('notes/<int:pk>/', views.NoteDetailView.as_view(), name='note-detail'),
    path('notes/', views.NoteListCreateView.as_view(), name='note-list'),
    # Discussions
    path('discussions/<int:pk>/report/', views.DiscussionReportView.as_view(), name='discussion-report'),
    path('discussions/<int:pk>/block/', views.DiscussionBlockAuthorView.as_view(), name='discussion-block-author'),
    path('blocked-users/', views.BlockedUsersView.as_view(), name='blocked-users'),
    path('blocked-users/<int:user_id>/', views.BlockedUserDetailView.as_view(), name='blocked-user-detail'),
    path('discussions/<int:pk>/vote/', views.DiscussionVoteView.as_view(), name='discussion-vote'),
    path('discussions/<int:pk>/replies/', views.DiscussionRepliesView.as_view(), name='discussion-replies'),
    path('discussions/<int:pk>/', views.DiscussionDetailView.as_view(), name='discussion-detail'),
    path('discussions/', views.DiscussionListCreateView.as_view(), name='discussion-list'),
    # Chat AI Assistant
    path('chat/', views.ChatAssistantView.as_view(), name='chat-assistant'),
    # Public "UPSC CMS question of the day" (official-key questions only; questions/views_daily.py).
    path('daily/', DailyQuestionView.as_view(), name='question-daily'),
    # Bug #P0-2 (2026-07-25): prod /media/recall_images/ 404s because
    # static(MEDIA_URL, ...) is DEBUG-only in crack_cms/urls.py AND the
    # render container doesn't ship the local PNGs in git. This view
    # streams the QuestionImage.file binary through Django instead.
    path('images/<int:image_id>/serve/', views.QuestionImageServeView.as_view(), name='question-image-serve'),
    # Public image facet counts. Without this explicit route the admin-only
    # `images/` router prefix captured `facets` as an image pk (HTTP 403).
    path('images/facets/', views.QuestionViewSet.as_view({'get': 'images_facets'}), name='question-image-facets'),
    # Admins: which figures this server can serve (questions.image_health).
    path('images/health/', views.QuestionImageHealthView.as_view(), name='question-image-health'),
    # Mistake Notebook: served only by /api/analytics/mistake-notebook/...
    # (what the frontend uses). The duplicate routes that used to live here
    # had a writable review state and a weaker add check, so they were
    # removed rather than kept in sync.
    # Study Time
    path('study-time/', views.StudyTimeView.as_view(), name='study-time'),
    # Quests
    path('quests/', views.UserQuestListView.as_view(), name='quest-list'),
    path('quests/<int:pk>/', views.UserQuestDetailView.as_view(), name='quest-detail'),
    path('quests/streak/', views.QuestStreakView.as_view(), name='quest-streak'),
    path('quests/streak/freeze/', views.QuestStreakFreezeView.as_view(), name='quest-streak-freeze'),
    # Topic Notes (manual + AI generation)
    path('topic-notes/published/', views.PublishedTopicNoteListView.as_view(), name='topic-note-published'),
    path('topic-notes/', views.TopicNoteCreateView.as_view(), name='topic-note-create'),
    path('topic-notes/<int:pk>/generate/', views.AITopicNoteGenerationView.as_view(), name='topic-note-generate'),

    # AI explanation endpoint
    path('<int:pk>/generate-explanation/', _generate_explanation, name='question-generate-explanation'),

    # 2026-11 medical-accuracy groups own these route files (docs/audit/MEDICAL_ACCURACY_DESIGN.md);
    # they come before the router, whose empty-prefix detail routes would otherwise shadow them.
    path('', include('questions.urls_notes')),
    path('', include('questions.urls_editorial')),
    path('', include('questions.urls_explanation_batch')),

    # Router URLs (QuestionViewSet, SubjectViewSet, etc.) - must be last
    path('', include(router.urls)),
]
