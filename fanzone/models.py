"""Models for Fanzone — rooms, messages, polls."""
import uuid
from django.db import models
from django.conf import settings


class Room(models.Model):
    """A fanzone room linked to a match."""
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    name = models.CharField(max_length=200)
    match_id = models.CharField(max_length=100, blank=True, default='')
    creator = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='created_rooms')
    is_private = models.BooleanField(default=False)
    invite_code = models.CharField(max_length=12, unique=True, null=True, blank=True)
    max_users = models.IntegerField(default=100)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-created_at']

    def __str__(self):
        return f"{self.name} ({'Private' if self.is_private else 'Public'})"

    def save(self, *args, **kwargs):
        if self.is_private and not self.invite_code:
            self.invite_code = uuid.uuid4().hex[:8].upper()
        super().save(*args, **kwargs)


class Message(models.Model):
    """Chat message in a room."""
    MESSAGE_TYPES = [
        ('text', 'Text'),
        ('emoji', 'Emoji'),
        ('system', 'System'),
    ]
    room = models.ForeignKey(Room, on_delete=models.CASCADE, related_name='messages')
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='messages')
    content = models.TextField()
    message_type = models.CharField(max_length=10, choices=MESSAGE_TYPES, default='text')
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['created_at']

    def __str__(self):
        return f"{self.user.username}: {self.content[:50]}"


class Poll(models.Model):
    """Poll in a room."""
    room = models.ForeignKey(Room, on_delete=models.CASCADE, related_name='polls')
    creator = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='polls')
    question = models.CharField(max_length=500)
    options = models.JSONField(default=list)
    votes = models.JSONField(default=dict)
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-created_at']

    def __str__(self):
        return f"Poll: {self.question[:50]}"

    def vote(self, user_id, option_index):
        """Record a vote."""
        self.votes[str(user_id)] = option_index
        self.save(update_fields=['votes'])

    def get_results(self):
        """Tally votes per option."""
        results = {i: 0 for i in range(len(self.options))}
        for opt_idx in self.votes.values():
            if opt_idx in results:
                results[opt_idx] += 1
        return results
