"""URL patterns for Fanzone app."""
from django.urls import path
from .views import (
    RoomListCreateView, RoomDetailView, JoinPrivateRoomView,
    MessageListView, PollListCreateView, PollVoteView
)

urlpatterns = [
    path('rooms/', RoomListCreateView.as_view(), name='room_list_create'),
    path('rooms/<uuid:pk>/', RoomDetailView.as_view(), name='room_detail'),
    path('rooms/join/', JoinPrivateRoomView.as_view(), name='join_private_room'),
    path('rooms/<uuid:room_id>/messages/', MessageListView.as_view(), name='room_messages'),
    path('rooms/<uuid:room_id>/polls/', PollListCreateView.as_view(), name='room_polls'),
    path('polls/<int:poll_id>/vote/', PollVoteView.as_view(), name='poll_vote'),
]
