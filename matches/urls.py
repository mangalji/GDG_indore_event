"""URL patterns for matches app."""
from django.urls import path
from .views import LiveMatchesView, MatchDetailView

urlpatterns = [
    path('live/', LiveMatchesView.as_view(), name='live_matches'),
    path('<str:match_id>/', MatchDetailView.as_view(), name='match_detail'),
]
