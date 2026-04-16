# Cricket Fan-Grid: Anti-Gravity Edition

A physics-based live cricket engagement platform where fans can gather in zero-gravity digital stadiums to watch matches, chat, create polls, and experience cricket with interactive physics simulations.

## Features

- **Physics-Based UI**: Match cards and elements float and react to physics (Zero-G, Anti-Gravity, Normal Gravity modes)
- **Real-Time Chat**: WebSocket-powered chat rooms with emoji reactions
- **Rooms System**: Create public/private rooms with invite codes
- **Polling**: Create live polls in rooms
- **Cheer Meter**: Collective fan energy visualization
- **AI Coach**: Google Gemini-powered cricket insights and analysis
- **Event Triggers**: Trigger physics effects for sixes, fours, wickets, and catches

## Tech Stack

- **Backend**: Django 5.x + Django REST Framework
- **Channels**: Django Channels 4.x with Redis (WebSockets)
- **Database**: MySQL
- **AI**: Google Generative AI
- **Frontend**: Vanilla JavaScript + Matter.js (physics engine)

## Setup

1. **Create virtual environment**
   ```bash
   python -m venv venv
   source venv/bin/activate  # Linux/Mac
   # or venv\Scripts\activate  # Windows
   ```

2. **Install dependencies**
   ```bash
   pip install -r requirements.txt
   ```

3. **Configure environment**
   ```bash
   cp .env.example .env
   # Edit .env with your database and API keys
   ```

4. **Run migrations**
   ```bash
   python manage.py migrate
   ```

5. **Start development server**
   ```bash
   python manage.py runserver
   ```

## Environment Variables

Create a `.env` file with:

```
SECRET_KEY=your-secret-key
DEBUG=True
ALLOWED_HOSTS=localhost,127.0.0.1

# Database
DB_NAME=cricket_fan_grid
DB_USER=root
DB_PASSWORD=yourpassword
DB_HOST=localhost
DB_PORT=3306

# Redis
REDIS_URL=redis://localhost:6379

# Google AI (for AI Coach)
GOOGLE_API_KEY=your-google-api-key
```

## Project Structure

```
cricket_fan_grid/
├── manage.py
├── requirements.txt
├── fanzone/           # Main app
│   ├── models.py      # Room, Message, Poll models
│   ├── views.py      # REST API views
│   ├── serializers.py
│   ├── urls.py
│   ├── consumers.py  # WebSocket consumers
│   └── routing.py    # WebSocket routing
├── ai_coach/         # AI Coach feature
│   ├── views.py
│   └── urls.py
├── matches/          # Match data
├── static/
│   ├── js/
│   │   ├── app.js        # Main app logic
│   │   ├── fanzone.js    # Fanzone screen logic
│   │   ├── physics-engine.js
│   │   └── sound-fx.js
│   └── css/
│       └── style.css
└── templates/
    └── index.html
```

## License

MIT