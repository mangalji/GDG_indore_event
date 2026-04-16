"""URL patterns for AI Coach app."""
from django.urls import path
from .views import AIInsightView, AICommentaryView

urlpatterns = [
    path('insights/', AIInsightView.as_view(), name='ai_insights'),
    path('commentary/', AICommentaryView.as_view(), name='ai_commentary'),
]
