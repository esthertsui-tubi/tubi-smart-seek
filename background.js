// Background Service Worker
console.log('Tubi Highlights Extractor: Background script loaded');

// Gemini API Configuration
const GEMINI_API_BASE_URL = 'https://generativelanguage.googleapis.com/v1beta';
const DEFAULT_API_KEY = 'AIzaSyC5AQZWzk5xX3m8bvbAZxJeEBklt4j7eJ8';

// Listen to messages from content script
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  console.log('Received message:', request.type);
  
  if (request.type === 'ANALYZE_SRT_WITH_AI') {
    handleAnalyzeSRT(request, sendResponse);
    return true; // Async response
  }
  
  if (request.type === 'OPEN_SETTINGS') {
    chrome.runtime.openOptionsPage();
    return false;
  }
  
  if (request.type === 'REQUEST_VIDEO_URL') {
    // TODO: Get video URL from network requests
    sendResponse({ videoUrl: null });
    return false;
  }
});

// Handle analyze SRT request with AI
async function handleAnalyzeSRT(request, sendResponse) {
  const { srtContent, videoDuration, userPreferences } = request;
  
  try {
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    console.log('🤖 Analyzing SRT with Gemini AI...');
    console.log('SRT Length:', srtContent.length, 'characters');
    console.log('Video Duration:', videoDuration, 'seconds');
    console.log('User Preferences:', userPreferences || '(none)');
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    
    // Get API Key
    const { apiKey } = await chrome.storage.local.get('apiKey');
    const finalApiKey = apiKey || DEFAULT_API_KEY;
    
    console.log('Using API key:', finalApiKey.substring(0, 10) + '...');
    
    // Call Gemini API to analyze SRT
    const highlights = await analyzeSRTWithGemini(
      finalApiKey, 
      srtContent, 
      videoDuration, 
      userPreferences
    );
    
    console.log('✅ AI Analysis Complete!');
    console.log('Generated', highlights.length, 'highlights');
    console.log('Highlights:', JSON.stringify(highlights, null, 2));
    
    // Return results
    sendResponse({ success: true, highlights });
    
  } catch (error) {
    console.error('❌ Error analyzing SRT:', error);
    console.error('Error details:', error.message);
    sendResponse({ 
      success: false, 
      error: error.message || 'Analysis failed, please retry' 
    });
  }
}


// Parse highlights JSON from text
function parseHighlightsFromText(text) {
  console.log('Parsing AI response:', text.substring(0, 500));
  
  // Try to extract JSON array
  const jsonMatch = text.match(/\[[\s\S]*\]/);
  if (!jsonMatch) {
    console.error('No JSON array found in response');
    throw new Error('Unable to extract JSON data from response');
  }
  
  try {
    const highlights = JSON.parse(jsonMatch[0]);
    
    // Validate format
    if (!Array.isArray(highlights) || highlights.length === 0) {
      throw new Error('Highlights format error - not an array or empty');
    }
    
    // Validate each highlight - support both old and new format
    for (const h of highlights) {
      if (typeof h.start_time !== 'number') {
        throw new Error('Highlight missing start_time field');
      }
      // Support both 'description' and 'title' fields
      if (!h.description && !h.title) {
        throw new Error('Highlight missing description or title field');
      }
    }
    
    console.log('Successfully parsed highlights:', highlights);
    return highlights;
  } catch (error) {
    console.error('JSON parse error:', error);
    throw new Error('Failed to parse highlights data: ' + error.message);
  }
}

// Analyze SRT content with Gemini AI
async function analyzeSRTWithGemini(apiKey, srtContent, videoDuration, userPreferences = '') {
  console.log(`📄 Original SRT length: ${srtContent.length} characters`);
  
  // Truncate SRT if too long (to avoid MAX_TOKENS error)
  const MAX_SRT_CHARS = 40000; // ~50% of max to leave room for response
  if (srtContent.length > MAX_SRT_CHARS) {
    console.warn(`⚠️ SRT too long (${srtContent.length} chars), truncating to ${MAX_SRT_CHARS}`);
    // Find a good breaking point (between subtitle entries)
    let truncated = srtContent.substring(0, MAX_SRT_CHARS);
    const lastDoubleNewline = truncated.lastIndexOf('\n\n');
    if (lastDoubleNewline > 0) {
      truncated = truncated.substring(0, lastDoubleNewline);
    }
    srtContent = truncated;
    console.log(`✂️ Truncated to ${srtContent.length} characters`);
  }
  
  // Build personalized prompt based on user preferences
  let userContext = '';
  if (userPreferences && userPreferences.trim()) {
    userContext = `
USER PREFERENCES: The user is particularly interested in: ${userPreferences}

IMPORTANT BALANCE:
- Include 3-5 highlights matching the user's interests (${userPreferences})
- Include 2-4 highlights covering KEY PLOT MOMENTS (regardless of user preferences)
- This ensures users can quickly navigate to both their favorite content AND important story moments`;
  } else {
    userContext = `
No specific user preferences provided.

FOCUS ON:
- Key plot moments and story turning points
- Most dramatic, emotional, or exciting scenes
- Important character developments
- Memorable or climactic sequences`;
  }
  
  const prompt = `Analyze the following movie subtitles (SRT format) and identify 5-8 highlight moments for quick video navigation.

VIDEO DURATION: ${Math.floor(videoDuration)} seconds (${Math.floor(videoDuration / 60)} minutes)

SUBTITLES (SRT FORMAT):
${srtContent}

[Note: Subtitles may be truncated. Focus on the available content.]

${userContext}

TASK:
Create a balanced set of highlights that help users:
1. Jump to content they're interested in (if preferences provided)
2. Navigate to key plot points and story developments
3. Find the most memorable or exciting moments

SELECTION CRITERIA:
- KEY PLOT MOMENTS: Opening, inciting incident, conflicts, turning points, climax, resolution
- EMOTIONAL PEAKS: Most dramatic, funny, touching, or intense scenes
- ACTION/EXCITEMENT: High-energy sequences, competitions, confrontations
${userPreferences ? `- USER INTERESTS: Scenes featuring ${userPreferences}` : ''}
- MEMORABILITY: Iconic lines, surprising twists, standout performances

INSTRUCTIONS:
1. Read through ALL subtitles to understand the full story arc
2. Identify 5-8 highlights (balance between plot importance and user interest)
3. Extract EXACT timestamps from SRT file (convert HH:MM:SS,mmm to seconds)
4. Create catchy titles (2-4 words) that describe what happens
5. Write brief descriptions (one sentence, 10-20 words max)
6. Ensure highlights are spread throughout the video (not clustered)

OUTPUT FORMAT - Return ONLY this JSON array:
[
  {
    "title": "Opening Scene",
    "description": "Main character introduced with establishing context and setting",
    "start_time": 45
  },
  {
    "title": "First Challenge",
    "description": "Protagonist faces their first major obstacle and conflict",
    "start_time": 420
  }
]

REQUIREMENTS:
✓ Return 5-8 highlights (not less than 5, not more than 8)
✓ Use ACTUAL timestamps from SRT file (convert HH:MM:SS,mmm to seconds)
✓ start_time must be between 0 and ${Math.floor(videoDuration)}
✓ Distribute highlights across the video timeline (early, middle, late)
✓ Balance user preferences with important plot moments
✓ Return ONLY the JSON array, no markdown, no explanations, no additional text`;

  try {
    console.log('📤 Sending request to Gemini API...');
    console.log('API URL:', `${GEMINI_API_BASE_URL}/models/gemini-2.5-flash:generateContent`);
    console.log('Prompt length:', prompt.length, 'characters');
    
    const requestBody = {
      contents: [
        {
          parts: [
            {
              text: prompt
            }
          ]
        }
      ],
      generationConfig: {
        temperature: 0.7,
        topK: 40,
        topP: 0.95,
        maxOutputTokens: 4096  // Increased to allow more response tokens
      }
    };
    
    // Try gemini-1.5-flash first (more stable)
    let modelName = 'gemini-1.5-flash';
    let response = await fetch(
      `${GEMINI_API_BASE_URL}/models/${modelName}:generateContent?key=${apiKey}`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(requestBody)
      }
    );
    
    console.log('📥 API Response status:', response.status, response.statusText);
    
    // If 404 or model not found, try gemini-2.5-flash
    if (response.status === 404 || response.status === 400) {
      console.log('Trying gemini-2.5-flash instead...');
      modelName = 'gemini-2.5-flash';
      response = await fetch(
        `${GEMINI_API_BASE_URL}/models/${modelName}:generateContent?key=${apiKey}`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json'
          },
          body: JSON.stringify(requestBody)
        }
      );
      console.log('📥 Second attempt response:', response.status, response.statusText);
    }
    
    if (!response.ok) {
      let errorData;
      let errorText = '';
      try {
        const responseText = await response.text();
        errorText = responseText;
        errorData = JSON.parse(responseText);
      } catch (e) {
        errorData = { error: { message: `HTTP ${response.status}: ${response.statusText}` } };
      }
      console.error('API Error response:', errorData);
      console.error('Response status:', response.status);
      console.error('Response text:', errorText.substring(0, 500));
      
      if (response.status === 502) {
        throw new Error('API server temporarily unavailable (502). The request might be too large. Please try again.');
      } else if (response.status === 503) {
        throw new Error('API service unavailable (503). Please try again in a moment.');
      } else if (response.status === 429) {
        throw new Error('API rate limit exceeded. Please wait a moment and try again.');
      } else {
        throw new Error(errorData.error?.message || `API Error: ${response.status} ${response.statusText}`);
      }
    }
    
    const data = await response.json();
    console.log('✅ Gemini API response received');
    console.log('Response data:', JSON.stringify(data, null, 2));
    
    // Check for safety/error reasons in response
    if (data.candidates && data.candidates[0]) {
      const candidate = data.candidates[0];
      console.log('Candidate data:', JSON.stringify(candidate, null, 2));
      
      if (candidate.finishReason && candidate.finishReason !== 'STOP') {
        console.error('⚠️ Unexpected finish reason:', candidate.finishReason);
        if (candidate.finishReason === 'SAFETY') {
          throw new Error('Content was blocked by safety filters. Please try with different content.');
        }
      }
    }
    
    // Parse response
    const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!text) {
      console.error('❌ Invalid response structure!');
      console.error('Full response:', JSON.stringify(data, null, 2));
      console.error('Candidates:', data.candidates);
      if (data.candidates && data.candidates[0]) {
        console.error('First candidate:', data.candidates[0]);
        console.error('Content:', data.candidates[0].content);
      }
      throw new Error('Invalid API response format - no text found. Check console for details.');
    }
    
    console.log('📝 AI Generated text:', text);
    
    // Extract JSON
    const highlights = parseHighlightsFromText(text);
    
    // Validate and ensure all required fields
    const validatedHighlights = highlights.map(h => ({
      title: h.title || 'Highlight',
      description: h.description || 'Exciting moment',
      start_time: Math.max(0, Math.min(h.start_time, videoDuration))
    }));
    
    console.log('✅ Validated highlights:', validatedHighlights);
    return validatedHighlights;
    
  } catch (error) {
    console.error('❌ Gemini API error:', error);
    console.error('Error stack:', error.stack);
    throw error;
  }
}

// Mock data (development stage)
function getMockHighlights(videoDuration) {
  const duration = videoDuration || 3600;
  return [
    {
      start_time: Math.floor(duration * 0.1),
      end_time: Math.floor(duration * 0.1) + 10,
      description: "Opening scene - Background introduction"
    },
    {
      start_time: Math.floor(duration * 0.3),
      end_time: Math.floor(duration * 0.3) + 15,
      description: "Climax - Main character faces major challenge"
    },
    {
      start_time: Math.floor(duration * 0.5),
      end_time: Math.floor(duration * 0.5) + 12,
      description: "Turning point - Unexpected development"
    },
    {
      start_time: Math.floor(duration * 0.8),
      end_time: Math.floor(duration * 0.8) + 20,
      description: "Final showdown - Resolution"
    }
  ];
}

async function checkCache(videoUrl) {
  try {
    const key = `cache_${hashUrl(videoUrl)}`;
    const result = await chrome.storage.local.get(key);
    
    if (result[key]) {
      const cached = result[key];
      const now = Date.now();
      const cacheAge = now - cached.timestamp;
      
      if (cacheAge < 24 * 60 * 60 * 1000) {
        return cached.highlights;
      }
    }
    
    return null;
  } catch (error) {
    console.error('Cache check error:', error);
    return null;
  }
}

async function cacheHighlights(videoUrl, highlights) {
  try {
    const key = `cache_${hashUrl(videoUrl)}`;
    await chrome.storage.local.set({
      [key]: {
        highlights,
        timestamp: Date.now()
      }
    });
    console.log('Highlights cached');
  } catch (error) {
    console.error('Cache save error:', error);
  }
}

// URL hash (simple version)
function hashUrl(url) {
  let hash = 0;
  for (let i = 0; i < url.length; i++) {
    const char = url.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash;
  }
  return Math.abs(hash).toString(36);
}

// Listen for installation events
chrome.runtime.onInstalled.addListener((details) => {
  if (details.reason === 'install') {
    console.log('Extension installed, opening setup page');
    chrome.runtime.openOptionsPage();
  }
});

