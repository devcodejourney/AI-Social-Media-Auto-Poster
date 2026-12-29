# Social Media Auto-Poster with AI

An automated social media posting system that uses Google's Gemini AI to generate engaging content and automatically posts it to multiple social media platforms at scheduled intervals.

## Features

- 🤖 AI-powered content generation using Google's Gemini (default: `gemini-2.5-flash`)
- 📱 Multi-platform posting support (Twitter/X, Facebook)
- ✍️ Platform-specific prompts (short posts for X, longer posts for Facebook)
- ⏰ Configurable posting schedule and topics via `.env`
- 🔄 Automatic retry (3 attempts) for AI generation, with per-platform success/failure logging
- 🧪 `DRY_RUN` mode to preview posts without publishing
- ✅ Platforms without credentials are skipped automatically
- 💓 `/health` endpoint showing last run status

## Prerequisites

- Node.js (v18 or higher)
- npm or yarn
- Social media platform developer accounts and API keys
- Google AI API key

## Installation

1. Clone the repository:

```bash
git clone https://github.com/devcodejourney/AI-Social-Media-Auto-Poster.git
cd AI-Social-Media-Auto-Poster
```

2. Install dependencies:

```bash
npm install
```

3. Copy `.env.example` to `.env` and fill in your values:

```bash
cp .env.example .env
```

```env
GOOGLE_API_KEY=your_google_ai_api_key
GEMINI_MODEL=gemini-2.5-flash
POST_INTERVAL_HOURS=5
POST_TOPICS=Artificial Intelligence,Web Development,JavaScript tips

# Twitter/X Credentials
TWITTER_CONSUMER_API_KEY=your_twitter_api_key
TWITTER_CONSUMER_API_SECRET=your_twitter_api_secret
TWITTER_ACCESS_TOKEN=your_twitter_access_token
TWITTER_ACCESS_TOKEN_SECRET=your_twitter_access_token_secret

# Facebook Credentials
FACEBOOK_ACCESS_TOKEN=your_facebook_access_token
FACEBOOK_PAGE_ID=your_facebook_page_id
```

## Usage

Start the server

```bash
npm start
```

The application will:

1. Start a server on the specified port (default: 3000)
2. Post immediately, then every `POST_INTERVAL_HOURS` (default: 5 hours)
3. Generate AI content based on topics
4. Automatically post to configured social media platforms

Check status at `http://localhost:3000/health`.

> Tip: set `DRY_RUN=true` in `.env` to test safely — posts are printed in the console instead of published.

## Configuration

### Posting Schedule

To modify the posting interval, set `POST_INTERVAL_HOURS` in your `.env` file:

```env
POST_INTERVAL_HOURS=5
```

## API KEYS

To learn more about how to get your api keys

- Facebook [https://developers.facebook.com/docs/]
- Google [https://aistudio.google.com]
- X formerly(twitter) [https://developer.twitter.com/en]

### Content Topics

Set `POST_TOPICS` in `.env` as comma-separated values, or edit the `defaultTopics` array in `utils.js`.

## Contributing

1. Fork the repository
2. Create your feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add some amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

## Future Enhancements

- LinkedIn integration (in progress)
- Additional social media platforms
- Enhanced error handling and logging
- Content performance analytics
- Custom prompt templates

## Author

**DevCode Journey** — [GitHub](https://github.com/devcodejourney)

## License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## Acknowledgments

- Google Generative AI
- Twitter API v2
- Facebook Graph API
- Toad Scheduler
