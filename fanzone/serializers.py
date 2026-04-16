"""Serializers for Fanzone app."""
from rest_framework import serializers
from .models import Room, Message, Poll


class RoomSerializer(serializers.ModelSerializer):
    """Serializer for rooms."""
    creator_name = serializers.CharField(source='creator.username', read_only=True)
    user_count = serializers.IntegerField(read_only=True, default=0)

    class Meta:
        model = Room
        fields = [
            'id', 'name', 'match_id', 'creator', 'creator_name',
            'is_private', 'invite_code', 'max_users', 'user_count', 'created_at'
        ]
        read_only_fields = ['id', 'creator', 'invite_code', 'created_at']


class RoomCreateSerializer(serializers.ModelSerializer):
    """Serializer for creating rooms."""
    class Meta:
        model = Room
        fields = ['name', 'match_id', 'is_private', 'max_users']


class MessageSerializer(serializers.ModelSerializer):
    """Serializer for messages."""
    username = serializers.CharField(source='user.username', read_only=True)
    avatar_color = serializers.CharField(source='user.avatar_color', read_only=True)

    class Meta:
        model = Message
        fields = ['id', 'room', 'user', 'username', 'avatar_color', 'content', 'message_type', 'created_at']
        read_only_fields = ['id', 'user', 'created_at']


class PollSerializer(serializers.ModelSerializer):
    """Serializer for polls."""
    creator_name = serializers.CharField(source='creator.username', read_only=True)
    results = serializers.SerializerMethodField()

    class Meta:
        model = Poll
        fields = ['id', 'room', 'creator', 'creator_name', 'question', 'options', 'votes', 'results', 'is_active', 'created_at']
        read_only_fields = ['id', 'creator', 'votes', 'created_at']

    def get_results(self, obj):
        return obj.get_results()
