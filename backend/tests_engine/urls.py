from django.urls import path, include
from rest_framework.routers import DefaultRouter
from . import views

router = DefaultRouter()
router.register(r'attempts', views.TestAttemptViewSet, basename='attempt')
router.register(r'', views.TestViewSet, basename='test')

urlpatterns = [
    # Before the router, whose test detail route would read "mock-patterns" as a test id.
    path('mock-patterns/', views.MockPatternsView.as_view(), name='test-mock-patterns'),
    path('', include(router.urls)),
]
