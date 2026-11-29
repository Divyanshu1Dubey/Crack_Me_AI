from django.urls import path

from . import views

urlpatterns = [
    # Public: discovery, search, detail, hosted files.
    path('home/', views.LibraryHomeView.as_view(), name='library-home'),
    path('resources/', views.LibraryResourceListView.as_view(), name='library-resources'),
    path('resources/<int:pk>/', views.LibraryResourceDetailView.as_view(), name='library-resource'),
    path('resources/<int:pk>/file/', views.LibraryFileView.as_view(), name='library-file'),
    path('resources/<int:pk>/view/', views.LibraryViewPingView.as_view(), name='library-view'),
    path('sitemap/', views.LibrarySitemapView.as_view(), name='library-sitemap'),
    path('facets/', views.LibraryFacetsView.as_view(), name='library-facets'),
    # Personal library (signed in).
    path('resources/<int:pk>/bookmark/', views.LibraryBookmarkView.as_view(), name='library-bookmark'),
    path('resources/<int:pk>/progress/', views.LibraryProgressView.as_view(), name='library-progress'),
    path('resources/<int:pk>/notes/', views.LibraryNotesView.as_view(), name='library-notes'),
    path('resources/<int:pk>/summary/', views.LibrarySummaryView.as_view(), name='library-summary'),
    path('notes/<int:pk>/', views.LibraryNoteDetailView.as_view(), name='library-note'),
    path('me/', views.LibraryMeView.as_view(), name='library-me'),
    path('collections/', views.LibraryCollectionsView.as_view(), name='library-collections'),
    path('collections/<int:pk>/', views.LibraryCollectionDetailView.as_view(), name='library-collection'),
    path('collections/<int:pk>/items/', views.LibraryCollectionItemsView.as_view(), name='library-collection-items'),
    path('collections/<int:pk>/items/<int:resource_id>/', views.LibraryCollectionItemView.as_view(),
         name='library-collection-item'),
    # Administration.
    path('admin/stats/', views.LibraryAdminStatsView.as_view(), name='library-admin-stats'),
    path('admin/runs/', views.LibraryAdminRunsView.as_view(), name='library-admin-runs'),
    path('admin/runs/<int:pk>/', views.LibraryAdminRunDetailView.as_view(), name='library-admin-run'),
    path('admin/runs/<int:pk>/retry/', views.LibraryAdminRetryView.as_view(), name='library-admin-retry'),
    path('admin/import-url/', views.LibraryAdminImportUrlView.as_view(), name='library-admin-import-url'),
    path('admin/resources/', views.LibraryAdminResourcesView.as_view(), name='library-admin-resources'),
    path('admin/resources/bulk/', views.LibraryAdminBulkView.as_view(), name='library-admin-bulk'),
    path('admin/sources/<int:pk>/', views.LibraryAdminSourceView.as_view(), name='library-admin-source'),
]
