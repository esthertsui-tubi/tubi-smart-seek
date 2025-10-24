// Content Script - Inject into Tubi page
console.log('Tubi Smart Seek Extractor: Content script loaded');

// Global variables
let videoElement = null;
let cachedHighlights = null; // Cache highlights for restoration
let timelineObserver = null; // MutationObserver for timeline changes
let lastTimelineElement = null; // Track last timeline element
let periodicCheckInterval = null; // Interval for periodic marker checks

// Initialize
function init() {
  console.log('🚀 Initializing Tubi Tubi Smart Seek Extractor...');
  
  // Wait for page to fully load
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
      console.log('📄 DOM Content Loaded, detecting video...');
      detectVideo();
    });
  } else {
    console.log('📄 Page already loaded, detecting video...');
    detectVideo();
  }
  
  // Continuously monitor for video element
  const observer = new MutationObserver(() => {
    if (!videoElement || !document.body.contains(videoElement)) {
      detectVideo();
    }
  });
  
  observer.observe(document.body, {
    childList: true,
    subtree: true
  });
}

// Detect video element
function detectVideo() {
  console.log('🔍 Detecting video element...');
  
  // Find video elements on page
  const videos = document.querySelectorAll('video');
  
  if (videos.length > 0) {
    videoElement = videos[0]; // Use first video element
    console.log('✅ Video element detected:', videoElement);
    console.log('Video src:', videoElement.src || videoElement.currentSrc);
    
    // Listen for video loading
    videoElement.addEventListener('loadedmetadata', onVideoLoaded);
    
    // If video already loaded, initialize UI directly
    if (videoElement.readyState >= 1) {
      onVideoLoaded();
    }
  } else {
    console.log('⏳ No video element found yet');
  }
}

// Video loaded successfully  
function onVideoLoaded() {
  console.log('✅ Video loaded. Duration:', videoElement.duration, 'seconds');
  console.log('✅ Video ready for highlight extraction');
}

// Simple error display - just log to console
function showError(message) {
  console.error('❌ Error:', message);
}

// Simple success display - just log to console
function showSuccess() {
  console.log('✅ Success: Highlights added to timeline');
}

// Display highlights - Add cue points to timeline
function displayHighlights(highlights) {
  if (!highlights || highlights.length === 0) {
    showError('No highlights found');
    return;
  }
  
  // Cache highlights for restoration when timeline reappears
  cachedHighlights = [...highlights]; // Deep copy to preserve data
  console.log('💾 Cached', highlights.length, 'highlights for restoration');
  console.log('💾 Cached data:', JSON.stringify(cachedHighlights, null, 2));
  
  // Find Tubi timeline container
  const timeline = findTimeline();
  if (!timeline) {
    console.error('Could not find timeline');
    showError('Timeline not found');
    return;
  }
  
  console.log('Timeline element found:', timeline);
  console.log('Timeline class:', timeline.className);
  console.log('Timeline computed styles:', window.getComputedStyle(timeline).position);
  
  // Track timeline element for observer
  lastTimelineElement = timeline;
  
  // Get video duration
  const duration = videoElement ? videoElement.duration : 0;
  if (!duration) {
    showError('Unable to get video duration');
    return;
  }
  
  // Ensure timeline container has relative positioning
  const currentPosition = window.getComputedStyle(timeline).position;
  if (currentPosition === 'static') {
    timeline.style.position = 'relative';
    console.log('Set timeline position to relative');
  }
  
  // Ensure timeline doesn't clip markers
  const overflow = window.getComputedStyle(timeline).overflow;
  console.log('Timeline overflow:', overflow);
  if (overflow === 'hidden') {
    timeline.style.overflow = 'visible';
    console.log('⚠️ Changed timeline overflow to visible');
  }
  
  // Get timeline dimensions for accurate positioning
  const timelineRect = timeline.getBoundingClientRect();
  const timelineWidth = timeline.offsetWidth;
  const timelineHeight = timeline.offsetHeight;
  
  console.log('Timeline dimensions:', {
    width: timelineWidth,
    height: timelineHeight,
    position: currentPosition
  });
  
  // Remove old markers
  const oldMarkers = document.querySelectorAll('.tubi-highlight-marker');
  console.log('🗑️ Removing old markers:', oldMarkers.length);
  oldMarkers.forEach(marker => marker.remove());
  
  // Add highlight markers to timeline
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  console.log('📍 Adding', highlights.length, 'markers to timeline...');
  console.log('Timeline element:', timeline);
  console.log('Timeline in DOM:', document.body.contains(timeline));
  console.log('Timeline visible:', timeline.offsetParent !== null);
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  highlights.forEach((highlight, index) => {
    const percentage = (highlight.start_time / duration) * 100;
    
    console.log(`📌 Creating marker ${index + 1}/${highlights.length} at ${percentage.toFixed(2)}%`, {
      title: highlight.title,
      time: highlight.start_time,
      percentage: percentage
    });
    
    // Create marker - positioned absolutely within the timeline container
    const marker = document.createElement('div');
    marker.className = 'tubi-highlight-marker';
    
    // Set horizontal position (CSS handles vertical positioning)
    marker.style.left = `${percentage}%`;
    
    marker.dataset.time = highlight.start_time;
    marker.dataset.description = highlight.description;
    marker.dataset.index = index;
    
    // Create tooltip
    const tooltip = document.createElement('div');
    tooltip.className = 'tubi-highlight-tooltip';
    tooltip.innerHTML = `
      <div class="tooltip-title">${highlight.title || 'Highlight'}</div>
      <div class="tooltip-description">${highlight.description}</div>
    `;
    marker.appendChild(tooltip);
    
    // Click to jump
    marker.addEventListener('click', (e) => {
      e.stopPropagation();
      e.preventDefault();
      console.log('Marker clicked, seeking to:', highlight.start_time);
      seekVideo(highlight.start_time);
    });
    
    // Show tooltip and change color on hover
    marker.addEventListener('mouseenter', () => {
      console.log('Marker hover:', highlight.description);
      tooltip.style.display = 'block';
      marker.style.background = 'rgb(255, 0, 0)'; // Red on hover - very visible
      marker.style.width = '6px';
      marker.style.boxShadow = '0 0 12px rgba(255, 0, 0, 1)';
    });
    
    marker.addEventListener('mouseleave', () => {
      tooltip.style.display = 'none';
      marker.style.background = 'rgb(255, 255, 19)'; // Back to yellow
      marker.style.width = '4px';
      marker.style.boxShadow = '0 0 8px rgba(255, 255, 19, 0.8)';
    });
    
    // Append to timeline - MUST BE INSIDE .yDQuj progress bar container
    timeline.appendChild(marker);
    
    console.log(`✅ Marker ${index + 1} appended to timeline`, {
      parentClass: timeline.className,
      parentTag: timeline.tagName,
      parentElement: timeline,
      markerElement: marker,
      markerInCorrectParent: marker.parentElement === timeline,
      markerParentClass: marker.parentElement?.className
    });
    
    // Verify marker is in DOM
    setTimeout(() => {
      const isInDOM = document.body.contains(marker);
      const isVisible = marker.offsetParent !== null;
      const rect = marker.getBoundingClientRect();
      console.log(`🔍 Marker ${index + 1} check after append:`, {
        inDOM: isInDOM,
        visible: isVisible,
        offsetParent: marker.offsetParent?.tagName,
        offsetParentClass: marker.offsetParent?.className,
        clientRect: {
          top: rect.top,
          left: rect.left,
          width: rect.width,
          height: rect.height
        },
        computedDisplay: window.getComputedStyle(marker).display,
        computedVisibility: window.getComputedStyle(marker).visibility
      });
      
      if (!isVisible || rect.width === 0) {
        console.error(`❌ Marker ${index + 1} is NOT visible!`);
      }
    }, 100);
  });
  
  console.log(`✅ Successfully added ${highlights.length} highlight markers to timeline`);
  console.log('📊 Timeline info:', {
    element: timeline.tagName,
    class: timeline.className,
    children: timeline.children.length,
    width: timeline.offsetWidth,
    height: timeline.offsetHeight,
    position: window.getComputedStyle(timeline).position
  });
  
  // Verify markers were added
  setTimeout(() => {
    const markers = document.querySelectorAll('.tubi-highlight-marker');
    console.log('🔍 Verification: Found', markers.length, 'markers in DOM');
    if (markers.length === 0) {
      console.error('❌ ERROR: No markers found in DOM after adding!');
      console.error('Timeline element:', timeline);
      console.error('Timeline HTML:', timeline.outerHTML.substring(0, 300));
    } else {
      markers.forEach((marker, idx) => {
        const bounds = marker.getBoundingClientRect();
        const isVisible = bounds.width > 0 && bounds.height > 0 && marker.offsetParent !== null;
        console.log(`📍 Marker ${idx + 1}:`, {
          left: marker.style.left,
          visible: isVisible,
          width: bounds.width,
          height: bounds.height,
          top: bounds.top,
          parent: marker.parentElement?.className
        });
        
        if (!isVisible) {
          console.warn(`⚠️ Marker ${idx + 1} is NOT visible!`);
        }
      });
    }
  }, 100);
  
  // Start observing timeline for changes/restoration
  startTimelineObserver();
  
  showSuccess();
}

// Show/Hide markers based on progress bar visibility
function updateMarkersVisibility() {
  console.log('🔍 Checking progress bar visibility...');
  
  // Find the progress bar
  const progressBar = document.querySelector('.yDQuj');
  
  if (!progressBar) {
    console.log('⚠️ Progress bar not found, hiding markers');
    hideMarkers();
    return;
  }
  
  // Check if progress bar is visible
  const isVisible = progressBar.offsetParent !== null && 
                    window.getComputedStyle(progressBar).display !== 'none' &&
                    window.getComputedStyle(progressBar).visibility !== 'hidden';
  
  console.log('Progress bar visible:', isVisible);
  
  if (isVisible) {
    showMarkers();
  } else {
    hideMarkers();
  }
}

// Show markers
function showMarkers() {
  const markers = document.querySelectorAll('.tubi-highlight-marker');
  if (markers.length === 0) {
    console.log('⚠️ No markers to show, need to create them first');
    // If markers don't exist yet but we have cached data, recreate them
    if (cachedHighlights && cachedHighlights.length > 0) {
      console.log('🔄 Recreating markers from cache...');
      displayHighlights(cachedHighlights);
    }
    return;
  }
  
  console.log('👁️ Showing', markers.length, 'markers');
  markers.forEach(marker => {
    marker.style.display = 'block';
  });
}

// Hide markers
function hideMarkers() {
  const markers = document.querySelectorAll('.tubi-highlight-marker');
  if (markers.length === 0) {
    return;
  }
  
  console.log('🙈 Hiding', markers.length, 'markers');
  markers.forEach(marker => {
    marker.style.display = 'none';
  });
}

// Start observing timeline for changes
function startTimelineObserver() {
  // Stop existing observer if any
  if (timelineObserver) {
    timelineObserver.disconnect();
  }
  
  // Create new observer to watch for progress bar visibility changes
  timelineObserver = new MutationObserver((mutations) => {
    // Check visibility on any mutation
    updateMarkersVisibility();
  });
  
  // Observe the entire player container for changes
  const playerContainer = document.querySelector('.SIG6O') || 
                          document.querySelector('[class*="player"]') || 
                          document.body;
  
  if (playerContainer) {
    timelineObserver.observe(playerContainer, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['style', 'class', 'hidden']
    });
    console.log('👁️ Started timeline observer on:', playerContainer.className || 'body');
    console.log('👁️ Watching for progress bar visibility changes');
  }
  
  // Also periodically check for markers
  startPeriodicCheck();
}

// Periodic check to update marker visibility
function startPeriodicCheck() {
  // Clear existing interval
  if (periodicCheckInterval) {
    clearInterval(periodicCheckInterval);
  }
  
  // Check every 500ms for progress bar visibility
  periodicCheckInterval = setInterval(() => {
    if (!cachedHighlights || cachedHighlights.length === 0) {
      return;
    }
    
    updateMarkersVisibility();
  }, 500); // Check every 0.5 seconds
  
  console.log('⏱️ Started periodic visibility check (every 0.5s)');
}

// Find Tubi timeline component - specifically the progress bar container
function findTimeline() {
  console.log('🔍 Searching for timeline progress bar container...');
  
  // Priority 1: Find .yDQuj (the progress bar container) - THIS IS WHERE MARKERS GO
  const yDQuj = document.querySelector('.yDQuj');
  if (yDQuj) {
    console.log('✅ Found .yDQuj progress bar container');
    console.log('Container:', yDQuj);
    console.log('Container class:', yDQuj.className);
    console.log('Container HTML:', yDQuj.outerHTML.substring(0, 200));
    console.log('Container position:', window.getComputedStyle(yDQuj).position);
    console.log('Container dimensions:', {
      width: yDQuj.offsetWidth,
      height: yDQuj.offsetHeight,
      left: yDQuj.offsetLeft,
      top: yDQuj.offsetTop
    });
    console.log('📍 THIS IS THE CORRECT CONTAINER for markers!');
    return yDQuj;
  }
  
  // Priority 2: Find .RDBql and use its parent
  const rdbql = document.querySelector('.RDBql');
  if (rdbql && rdbql.parentElement) {
    console.log('✅ Found .RDBql, using parent container');
    console.log('Parent:', rdbql.parentElement);
    console.log('Parent class:', rdbql.parentElement.className);
    return rdbql.parentElement;
  }
  
  // Priority 3: Find .SIG6O and look for progress container inside
  const sig6o = document.querySelector('.SIG6O');
  if (sig6o) {
    const progressContainer = sig6o.querySelector('div[class*="progress"], div[class*="bar"]');
    if (progressContainer) {
      console.log('✅ Found progress container inside .SIG6O');
      return progressContainer;
    }
    console.log('⚠️ Found .SIG6O but no progress container, using it');
    return sig6o;
  }
  
  // Fallback: Try broader search
  console.warn('⚠️ Timeline not found with specific selectors, trying broader search...');
  const progressElements = document.querySelectorAll('[class*="progress"], [class*="seek"], [class*="timeline"]');
  for (const element of progressElements) {
    const style = window.getComputedStyle(element);
    // Look for elements that are likely progress bars (horizontal, reasonable width)
    if (element.offsetWidth > 100 && element.offsetHeight < 50) {
      console.log('Found potential progress bar:', element.className);
      return element;
    }
  }
  
  console.error('❌ Timeline not found anywhere in DOM');
  return null;
}

// Format time (seconds -> MM:SS)
function formatTime(seconds) {
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
}

// Seek video
function seekVideo(time) {
  if (!videoElement) {
    console.error('Video element not found');
    return;
  }
  
  videoElement.currentTime = time;
  
  // Play if paused
  if (videoElement.paused) {
    videoElement.play();
  }
  
  console.log('Video seeked to:', time);
}

// Observe timeline changes (initial setup)
let initialTimelineObserver = null;
let lastObserverCheckTime = 0;

function observeTimeline() {
  // Prevent multiple observers
  if (initialTimelineObserver) {
    console.log('⚠️ Initial timeline observer already running');
    return;
  }
  
  initialTimelineObserver = new MutationObserver(() => {
    // Throttle checks to every 500ms to avoid excessive calls
    const now = Date.now();
    if (now - lastObserverCheckTime < 500) {
      return;
    }
    lastObserverCheckTime = now;
    
    const timeline = findTimeline();
    if (timeline && !timeline.querySelector('.tubi-highlight-marker')) {
      console.log('✅ Timeline appeared, ready for markers');
      
      // If we have cached highlights and no markers, restore them
      if (cachedHighlights && cachedHighlights.length > 0) {
        console.log('🔄 Initial timeline detected with cached highlights, restoring...');
        setTimeout(() => {
          restoreMarkersIfNeeded();
        }, 300);
      }
    }
  });
  
  initialTimelineObserver.observe(document.body, {
    childList: true,
    subtree: true
  });
  
  console.log('👁️ Started initial timeline observer');
}

// Listen for messages from popup
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  console.log('Content script received message:', request.type);
  
  if (request.type === 'EXTRACT_HIGHLIGHTS_FROM_POPUP') {
    // Extract with real AI analysis - NO FALLBACK
    extractHighlightsWithAI(request.userPreferences)
      .then((result) => {
        sendResponse(result);
      })
      .catch((error) => {
        console.error('❌ AI extraction failed:', error);
        sendResponse({ 
          success: false, 
          error: 'AI analysis failed: ' + error.message + '. Please check your API key in the popup settings.'
        });
      });
    
    return true; // Async response
  }
  
  // For testing: allow manual trigger of mock data
  if (request.type === 'EXTRACT_HIGHLIGHTS_MOCK') {
    extractHighlightsWithMockData()
      .then((result) => {
        sendResponse(result);
      })
      .catch((error) => {
        sendResponse({ success: false, error: error.message });
      });
    
    return true;
  }
});

// Extract highlights with AI analysis
async function extractHighlightsWithAI(userPreferences = '') {
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  console.log('🤖 Extracting highlights with AI...');
  console.log('User preferences:', userPreferences || '(none)');
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  
  // Check video element
  if (!videoElement) {
    console.log('Video element not found, detecting...');
    detectVideo();
    if (!videoElement) {
      console.error('❌ Still no video element after detection');
      throw new Error('Video element not found. Please ensure video is loaded.');
    }
  }
  
  // Get video duration
  const duration = videoElement.duration;
  if (!duration || duration === 0) {
    console.error('❌ Video duration is 0 or invalid');
    throw new Error('Unable to get video duration. Please wait for video to load.');
  }
  
  console.log('✅ Video duration:', duration, 'seconds');
  
  // Load SRT content
  console.log('📂 Loading SRT file...');
  const srtContent = await loadSRTFile();
  console.log('✅ SRT content loaded, length:', srtContent.length);
  console.log('First 200 chars:', srtContent.substring(0, 200));
  
  // Call background script to analyze with AI
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  console.log('📤 Sending message to background.js');
  console.log('Message type: ANALYZE_SRT_WITH_AI');
  console.log('SRT length:', srtContent.length);
  console.log('Video duration:', duration);
  console.log('User preferences:', userPreferences || '(none)');
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  
  const response = await new Promise((resolve, reject) => {
    chrome.runtime.sendMessage({
      type: 'ANALYZE_SRT_WITH_AI',
      srtContent: srtContent,
      videoDuration: duration,
      userPreferences: userPreferences
    }, (response) => {
      console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
      console.log('📥 Received response from background.js');
      console.log('Response:', JSON.stringify(response, null, 2));
      
      if (chrome.runtime.lastError) {
        console.error('━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
        console.error('❌ Chrome runtime error!');
        console.error('Error:', chrome.runtime.lastError);
        console.error('Message:', chrome.runtime.lastError.message);
        console.error('━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
        reject(new Error(chrome.runtime.lastError.message));
      } else if (response && response.success) {
        console.log('✅ Response is successful');
        resolve(response);
      } else {
        console.error('━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
        console.error('❌ Response indicates failure');
        console.error('Error:', response?.error || 'Unknown error');
        console.error('━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
        console.warn('⚠️ Please check background.js console for detailed API response');
        console.warn('⚠️ Look for "Response data:" and "Candidate data:" logs');
        reject(new Error(response?.error || 'AI analysis failed'));
      }
    });
  });
  
  console.log('✅ AI highlights received:', response.highlights?.length || 0, 'items');
  console.log('Highlights data:', JSON.stringify(response.highlights, null, 2));
  
  // Display on timeline
  console.log('📍 Displaying highlights on timeline...');
  displayHighlights(response.highlights);
  
  return { 
    success: true, 
    count: response.highlights.length,
    message: 'Added to timeline'
  };
}

// Extract content_id from page URL
function getContentId() {
  // URL formats:
  // https://tubitv.com/movies/559020/terrifier
  // https://tubitv.com/tv-shows/559020/...
  const urlMatch = window.location.pathname.match(/\/(movies|tv-shows)\/(\d+)/);
  if (urlMatch && urlMatch[2]) {
    console.log('✅ Extracted content_id:', urlMatch[2]);
    return urlMatch[2];
  }
  
  console.error('❌ Could not extract content_id from URL:', window.location.href);
  return null;
}

// Get or generate device_id
function getDeviceId() {
  // Try to get existing device_id from localStorage
  let deviceId = localStorage.getItem('tubi_device_id');
  
  if (!deviceId) {
    // Generate a new UUID-like device_id
    deviceId = 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function(c) {
      const r = Math.random() * 16 | 0;
      const v = c === 'x' ? r : (r & 0x3 | 0x8);
      return v.toString(16);
    });
    
    // Save to localStorage for future use
    localStorage.setItem('tubi_device_id', deviceId);
    console.log('🆕 Generated new device_id:', deviceId);
  } else {
    console.log('✅ Using existing device_id:', deviceId);
  }
  
  return deviceId;
}

// Fetch content metadata from Tubi API
async function fetchTubiContentMetadata(contentId, deviceId) {
  const apiUrl = `https://content-cdn.production-public.tubi.io/cms/content?app_id=tubitv&platform=amazon&device_id=${deviceId}&content_id=${contentId}`;
  
  console.log('📡 Fetching Tubi content metadata...');
  console.log('API URL:', apiUrl);
  
  try {
    const response = await fetch(apiUrl);
    
    if (!response.ok) {
      throw new Error(`API request failed: ${response.status} ${response.statusText}`);
    }
    
    const data = await response.json();
    console.log('✅ Tubi API response received');
    console.log('Content:', {
      title: data.title,
      duration: data.duration,
      has_subtitle: data.has_subtitle,
      year: data.year,
      type: data.detailed_type
    });
    
    return data;
  } catch (error) {
    console.error('❌ Failed to fetch Tubi content metadata:', error);
    throw error;
  }
}

// Load SRT file content from Tubi API
async function loadSRTFile() {
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  console.log('🎬 Starting SRT loading process...');
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  
  try {
    // Step 1: Extract content_id from URL
    const contentId = getContentId();
    if (!contentId) {
      throw new Error('Could not extract content_id from page URL. Please ensure you are on a Tubi video page.');
    }
    
    // Step 2: Get or generate device_id
    const deviceId = getDeviceId();
    
    // Step 3: Fetch content metadata from Tubi API
    const metadata = await fetchTubiContentMetadata(contentId, deviceId);
    
    // Step 4: Check if subtitles are available
    if (!metadata.has_subtitle || !metadata.subtitles || metadata.subtitles.length === 0) {
      console.error('❌ No subtitles available for this content');
      console.log('Content metadata:', {
        title: metadata.title,
        has_subtitle: metadata.has_subtitle,
        subtitles: metadata.subtitles
      });
      throw new Error('This video does not have subtitles available. Highlights cannot be generated without subtitles.');
    }
    
    // Step 5: Get subtitle URL (use first English subtitle)
    const englishSubtitle = metadata.subtitles.find(sub => 
      sub.lang === 'English' || sub.lang_alpha3 === 'eng'
    ) || metadata.subtitles[0];
    
    // Force HTTPS to avoid Mixed Content errors
    let srtUrl = englishSubtitle.url;
    if (srtUrl.startsWith('http://')) {
      srtUrl = srtUrl.replace('http://', 'https://');
      console.log('🔒 Converted HTTP to HTTPS for security');
    }
    
    console.log('📄 Subtitle URL:', srtUrl);
    console.log('Language:', englishSubtitle.lang);
    
    // Step 6: Fetch SRT content from URL
    console.log('⬇️ Downloading SRT file...');
    const srtResponse = await fetch(srtUrl);
    
    if (!srtResponse.ok) {
      throw new Error(`Failed to download SRT file: ${srtResponse.status} ${srtResponse.statusText}`);
    }
    
    const srtContent = await srtResponse.text();
    console.log('✅ SRT file loaded successfully');
    console.log('SRT length:', srtContent.length, 'characters');
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    
    return srtContent;
    
  } catch (error) {
    console.error('━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    console.error('❌ Error loading SRT:', error.message);
    console.error('━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    throw error;
  }
}

// Keep mock data function for fallback/testing
async function extractHighlightsWithMockData() {
  console.log('Extracting highlights with mock data...');
  
  // Check video element
  if (!videoElement) {
    detectVideo();
    if (!videoElement) {
      throw new Error('Video element not found. Please ensure video is loaded.');
    }
  }
  
  // Get video duration
  const duration = videoElement.duration;
  if (!duration || duration === 0) {
    throw new Error('Unable to get video duration. Please wait for video to load.');
  }
  
  console.log('Video duration:', duration);
  
  // Generate mock highlights data
  const mockHighlights = generateMockHighlights(duration);
  
  console.log('Mock highlights generated:', mockHighlights);
  
  // Display on timeline
  displayHighlights(mockHighlights);
  
  return { 
    success: true, 
    count: mockHighlights.length,
    message: 'Added to timeline'
  };
}

// Generate mock highlights data (5-8 highlights)
function generateMockHighlights(duration) {
  const highlights = [
    {
      start_time: duration * 0.05,
      title: "Opening Scene",
      description: "Main characters introduced with establishing shots and background music setting the tone"
    },
    {
      start_time: duration * 0.15,
      title: "First Challenge",
      description: "Protagonist encounters the first obstacle that will drive the story forward"
    },
    {
      start_time: duration * 0.28,
      title: "Rising Tension",
      description: "Conflicts intensify as stakes become higher and relationships are tested"
    },
    {
      start_time: duration * 0.42,
      title: "Key Discovery",
      description: "Important revelation that changes the protagonist's understanding of the situation"
    },
    {
      start_time: duration * 0.58,
      title: "Major Confrontation",
      description: "Intense face-off between main characters with dramatic dialogue and powerful performances"
    },
    {
      start_time: duration * 0.70,
      title: "Emotional Peak",
      description: "The most touching moment with heartfelt exchanges and character vulnerability"
    },
    {
      start_time: duration * 0.82,
      title: "Climactic Battle",
      description: "Epic showdown with high energy and stunning visuals as conflicts reach their peak"
    },
    {
      start_time: duration * 0.92,
      title: "Resolution",
      description: "Satisfying conclusion that wraps up storylines and shows character growth"
    }
  ];
  
  return highlights;
}

// Initialize
init();
observeTimeline();

