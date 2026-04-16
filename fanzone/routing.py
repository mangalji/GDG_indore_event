"""WebSocket URL routing for Fanzone."""
from django.urls import re_path
from .consumers import FanzoneConsumer

websocket_urlpatterns = [
    re_path(r'ws/fanzone/(?P<room_id>[^/]+)/$', FanzoneConsumer.as_asgi()),
]
