# Tubi Highlights Extractor

AI-powered Chrome extension that extracts and displays **personalized video highlights** on Tubi.tv using Gemini 2.5 Flash.

## Features

- 🎯 **Personalized Highlights**: Enter your preferences (sports, talk shows, action, etc.) to get tailored highlights
- 🤖 **AI-Powered Analysis**: Uses Gemini 2.5 Flash to analyze subtitle content
- 🎬 **Interactive Timeline**: Visual markers on the video player timeline
- ⚡ **Quick Navigation**: Click markers to jump to exciting moments
- 💾 **Subtitle-Based**: Works by analyzing SRT subtitle files (no video copyright issues)

## Installation

1. **Clone or Download** this repository
2. Open Chrome and go to `chrome://extensions/`
3. Enable **Developer mode** (toggle in top right)
4. Click **Load unpacked**
5. Select the extension folder

## API Key

The extension comes with a default API key: `AIzaSyC5AQZWzk5xX3m8bvbAZxJeEBklt4j7eJ8`

If you want to use your own:
- Get your Gemini API key from [Google AI Studio](https://makersuite.google.com/app/apikey)
- Replace the `DEFAULT_API_KEY` in `background.js`

## Model

This extension uses **Gemini 2.5 Flash** for AI-powered subtitle analysis and highlight extraction.

## Usage

1. Open any video on [Tubi.tv](https://tubitv.com)
2. Click the extension icon
3. **(Optional)** Enter your preferences (e.g., "sports, action movies, comedy")
4. Toggle **ON** to extract highlights
5. Wait for AI analysis
6. View highlight markers on the video timeline
7. Click markers to jump to highlights
8. Hover over markers to see title and description

## How It Works

1. **User Preferences**: You can specify your interests (optional)
2. **SRT Analysis**: The extension loads subtitle files and sends them to Gemini AI
3. **AI Processing**: Gemini analyzes the dialogue and identifies exciting moments
4. **Personalization**: If preferences are provided, AI prioritizes matching content
5. **Visual Display**: Highlights appear as markers on the timeline

## Current Implementation

- Uses `sample.srt` file for testing (includes sample subtitles)
- Replace with real subtitle files for production use
- AI analyzes text content instead of video to avoid copyright issues

## Files Structure

```
/
├── manifest.json     # Extension config
├── background.js     # API calls & AI analysis
├── content.js        # Timeline markers injection
├── popup.html/js     # User preferences & toggle
├── styles.css        # Marker & tooltip styles
├── sample.srt        # Sample subtitle file
└── icons/            # Extension icons
```

---

**Powered by Gemini 2.5 Flash** 🤖
