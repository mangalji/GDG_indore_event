"""
WebSocket consumers for Fanzone — real-time chat, emoji, polls, cheer meter.
"""
import json
from channels.generic.websocket import AsyncJsonWebsocketConsumer
from channels.db import database_sync_to_async
from django.contrib.auth import get_user_model

User = get_user_model()


class FanzoneConsumer(AsyncJsonWebsocketConsumer):
    """Main WebSocket consumer for a fanzone room."""

    async def connect(self):
        self.room_id = self.scope['url_route']['kwargs']['room_id']
        self.room_group = f'fanzone_{self.room_id}'
        self.user = self.scope.get('user')

        if not self.user or not self.user.is_authenticated:
            await self.close()
            return

        # Join room group
        await self.channel_layer.group_add(self.room_group, self.channel_name)
        await self.accept()

        print(f"✅ User {self.user.username} connected to room {self.room_id}")

        # Notify room
        await self.channel_layer.group_send(self.room_group, {
            'type': 'user_joined',
            'username': self.user.username,
            'avatar_color': self.user.avatar_color,
        })

        # Send message history
        messages = await self.get_message_history()
        await self.send_json({
            'type': 'message_history',
            'messages': messages,
        })

    async def disconnect(self, close_code):
        if hasattr(self, 'room_group'):
            await self.channel_layer.group_send(self.room_group, {
                'type': 'user_left',
                'username': getattr(self.user, 'username', 'Unknown'),
            })
            await self.channel_layer.group_discard(self.room_group, self.channel_name)

    async def receive_json(self, content, **kwargs):
        """Handle incoming WebSocket messages."""
        msg_type = content.get('type', '')
        handler = getattr(self, f'handle_{msg_type}', None)
        if handler:
            await handler(content)

    # ── Message Handlers ─────────────────────────────────────────

    async def handle_chat_message(self, data):
        """Handle a chat message."""
        message_content = data.get('content', '').strip()
        if not message_content:
            return
        msg_type = data.get('message_type', 'text')
        saved = await self.save_message(message_content, msg_type)
        await self.channel_layer.group_send(self.room_group, {
            'type': 'chat_message',
            'id': saved['id'],
            'username': self.user.username,
            'avatar_color': self.user.avatar_color,
            'content': message_content,
            'message_type': msg_type,
            'created_at': saved['created_at'],
        })

    async def handle_emoji_reaction(self, data):
        """Handle emoji reaction — broadcast to all."""
        emoji = data.get('emoji', '🏏')
        await self.channel_layer.group_send(self.room_group, {
            'type': 'emoji_reaction',
            'emoji': emoji,
            'username': self.user.username,
            'avatar_color': self.user.avatar_color,
            'x': data.get('x', 0.5),
            'y': data.get('y', 0.5),
            'velocity': data.get('velocity', {'x': 0, 'y': -5}),
        })
        # Also broadcast cheer increase
        await self.channel_layer.group_send(self.room_group, {
            'type': 'cheer_update',
            'delta': 3,
            'username': self.user.username,
        })

    async def handle_cheer(self, data):
        """Handle cheer burst."""
        await self.channel_layer.group_send(self.room_group, {
            'type': 'cheer_burst',
            'username': self.user.username,
            'avatar_color': self.user.avatar_color,
            'intensity': data.get('intensity', 1),
        })
        await self.channel_layer.group_send(self.room_group, {
            'type': 'cheer_update',
            'delta': 8,
            'username': self.user.username,
        })

    async def handle_poll_vote(self, data):
        """Handle poll vote."""
        poll_id = data.get('poll_id')
        option = data.get('option')
        if poll_id is not None and option is not None:
            result = await self.vote_on_poll(poll_id, option)
            if result:
                await self.channel_layer.group_send(self.room_group, {
                    'type': 'poll_update',
                    'poll_id': poll_id,
                    'votes': result['votes'],
                    'results': result['results'],
                })

    async def handle_match_event(self, data):
        """Handle major match events (six, wicket, etc.) — triggers chaos."""
        await self.channel_layer.group_send(self.room_group, {
            'type': 'match_event',
            'event': data.get('event', 'boundary'),
            'description': data.get('description', ''),
            'username': self.user.username,
        })

    async def handle_typing(self, data):
        """Broadcast typing indicator."""
        await self.channel_layer.group_send(self.room_group, {
            'type': 'user_typing',
            'username': self.user.username,
        })

    # ── Group Event Dispatchers ──────────────────────────────────

    async def chat_message(self, event):
        await self.send_json({
            'type': 'chat_message',
            'id': event.get('id'),
            'username': event['username'],
            'avatar_color': event['avatar_color'],
            'content': event['content'],
            'message_type': event.get('message_type', 'text'),
            'created_at': event.get('created_at', ''),
        })

    async def emoji_reaction(self, event):
        await self.send_json({
            'type': 'emoji_reaction',
            'emoji': event['emoji'],
            'username': event['username'],
            'avatar_color': event['avatar_color'],
            'x': event.get('x', 0.5),
            'y': event.get('y', 0.5),
            'velocity': event.get('velocity', {'x': 0, 'y': -5}),
        })

    async def cheer_update(self, event):
        await self.send_json({
            'type': 'cheer_update',
            'delta': event['delta'],
            'username': event.get('username', ''),
        })

    async def cheer_burst(self, event):
        await self.send_json({
            'type': 'cheer_burst',
            'username': event['username'],
            'avatar_color': event['avatar_color'],
            'intensity': event.get('intensity', 1),
        })

    async def poll_update(self, event):
        await self.send_json({
            'type': 'poll_update',
            'poll_id': event['poll_id'],
            'votes': event['votes'],
            'results': event['results'],
        })

    async def match_event(self, event):
        await self.send_json({
            'type': 'match_event',
            'event': event['event'],
            'description': event.get('description', ''),
            'username': event.get('username', ''),
        })

    async def user_joined(self, event):
        await self.send_json({
            'type': 'user_joined',
            'username': event['username'],
            'avatar_color': event.get('avatar_color', '#00f0ff'),
        })

    async def user_left(self, event):
        await self.send_json({
            'type': 'user_left',
            'username': event['username'],
        })

    async def user_typing(self, event):
        if event['username'] != self.user.username:
            await self.send_json({
                'type': 'user_typing',
                'username': event['username'],
            })

    async def ai_insight(self, event):
        """Receive AI insight broadcast."""
        await self.send_json({
            'type': 'ai_insight',
            'insights': event['insights'],
        })

    # ── Database Operations ──────────────────────────────────────

    @database_sync_to_async
    def get_message_history(self):
        from .models import Message
        messages = Message.objects.filter(
            room_id=self.room_id
        ).select_related('user').order_by('-created_at')[:50]
        return [{
            'id': m.id,
            'username': m.user.username,
            'avatar_color': m.user.avatar_color,
            'content': m.content,
            'message_type': m.message_type,
            'created_at': m.created_at.isoformat(),
        } for m in reversed(messages)]

    @database_sync_to_async
    def save_message(self, content, msg_type='text'):
        from .models import Message
        msg = Message.objects.create(
            room_id=self.room_id,
            user=self.user,
            content=content,
            message_type=msg_type,
        )
        return {'id': msg.id, 'created_at': msg.created_at.isoformat()}

    @database_sync_to_async
    def vote_on_poll(self, poll_id, option):
        from .models import Poll
        try:
            poll = Poll.objects.get(id=poll_id, is_active=True)
            poll.vote(self.user.id, option)
            return {'votes': poll.votes, 'results': poll.get_results()}
        except Poll.DoesNotExist:
            return None
