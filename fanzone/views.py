"""API views for Fanzone app."""
from rest_framework import generics, status
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated
from .models import Room, Message, Poll
from .serializers import RoomSerializer, RoomCreateSerializer, MessageSerializer, PollSerializer


class RoomListCreateView(generics.ListCreateAPIView):
    """List public rooms or create a new room."""
    permission_classes = [IsAuthenticated]

    def get_serializer_class(self):
        if self.request.method == 'POST':
            return RoomCreateSerializer
        return RoomSerializer

    def get_queryset(self):
        qs = Room.objects.filter(is_private=False)
        match_id = self.request.query_params.get('match_id')
        if match_id:
            qs = qs.filter(match_id=match_id)
        return qs

    def perform_create(self, serializer):
        serializer.save(creator=self.request.user)

    def create(self, request, *args, **kwargs):
        serializer = RoomCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        room = serializer.save(creator=request.user)
        return Response(RoomSerializer(room).data, status=status.HTTP_201_CREATED)


class RoomDetailView(generics.RetrieveAPIView):
    """Get room details."""
    queryset = Room.objects.all()
    serializer_class = RoomSerializer
    permission_classes = [IsAuthenticated]


class JoinPrivateRoomView(APIView):
    """Join a private room via invite code."""
    permission_classes = [IsAuthenticated]

    def post(self, request):
        invite_code = request.data.get('invite_code', '').strip().upper()
        if not invite_code:
            return Response({'error': 'Invite code required'}, status=400)
        try:
            room = Room.objects.get(invite_code=invite_code)
            return Response(RoomSerializer(room).data)
        except Room.DoesNotExist:
            return Response({'error': 'Invalid invite code'}, status=404)


class MessageListView(generics.ListAPIView):
    """List messages for a room (last 50)."""
    serializer_class = MessageSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        room_id = self.kwargs['room_id']
        return Message.objects.filter(room_id=room_id).order_by('-created_at')[:50]


class PollListCreateView(generics.ListCreateAPIView):
    """List and create polls for a room."""
    serializer_class = PollSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        room_id = self.kwargs['room_id']
        return Poll.objects.filter(room_id=room_id, is_active=True)

    def perform_create(self, serializer):
        serializer.save(creator=self.request.user)


class PollVoteView(APIView):
    """Vote on a poll."""
    permission_classes = [IsAuthenticated]

    def post(self, request, poll_id):
        try:
            poll = Poll.objects.get(id=poll_id, is_active=True)
        except Poll.DoesNotExist:
            return Response({'error': 'Poll not found'}, status=404)

        option = request.data.get('option')
        if option is None or option < 0 or option >= len(poll.options):
            return Response({'error': 'Invalid option'}, status=400)

        poll.vote(request.user.id, option)
        return Response(PollSerializer(poll).data)
