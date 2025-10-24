// Popup Script
console.log('Popup script loaded');

const extractButton = document.getElementById('extract-button');
const statusMessage = document.getElementById('status-message');
const userPreferencesInput = document.getElementById('user-preferences');

// Load saved preferences
chrome.storage.local.get('userPreferences', (result) => {
  if (result.userPreferences) {
    userPreferencesInput.value = result.userPreferences;
  }
});

// Save preferences on input change
userPreferencesInput.addEventListener('blur', () => {
  const preferences = userPreferencesInput.value.trim();
  chrome.storage.local.set({ userPreferences: preferences });
  console.log('Preferences saved:', preferences);
});

// Show status message
function showStatus(message, type = 'info') {
  statusMessage.textContent = message;
  statusMessage.className = `status-message ${type}`;
  statusMessage.style.display = 'block';
  
  if (type !== 'loading') {
    setTimeout(() => {
      statusMessage.style.display = 'none';
    }, 3000);
  }
}

// Button click handler
if (extractButton) {
  extractButton.addEventListener('click', async () => {
    // Prevent multiple clicks
    if (extractButton.disabled) return;
    
    // Get current tab
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    
    // Check if on Tubi page
    if (!tab.url.includes('tubitv.com') && !tab.url.includes('web-alpha.production-public.tubi.io/')) {
      showStatus('Please open a Tubi video page', 'error');
      return;
    }
    
    // Disable button and show loading state
    extractButton.disabled = true;
    extractButton.classList.add('loading');
    showStatus('Analyzing video and extracting highlights...', 'loading');
    
    // Get user preferences
    const userPreferences = userPreferencesInput.value.trim();
    
    // Send message to content script with preferences
    chrome.tabs.sendMessage(tab.id, { 
      type: 'EXTRACT_HIGHLIGHTS_FROM_POPUP',
      userPreferences: userPreferences
    }, (response) => {
      // Re-enable button
      extractButton.disabled = false;
      extractButton.classList.remove('loading');
      
      if (chrome.runtime.lastError) {
        console.error('Communication error:', chrome.runtime.lastError);
        showStatus('Connection failed. Please refresh the page.', 'error');
        return;
      }
      
      if (response && response.success) {
        showStatus(`✅ Success! Added ${response.count} highlights to timeline`, 'success');
      } else {
        showStatus(response?.error || 'Extraction failed', 'error');
      }
    });
  });
}

// Check current tab on load
chrome.tabs.query({ active: true, currentWindow: true }, ([tab]) => {
  if (tab && (tab.url.includes('tubitv.com') || tab.url.includes('web-alpha.production-public.tubi.io/'))) {
    showStatus('✅ Tubi page detected. Click button to extract!', 'success');
  } else {
    showStatus('⚠️ Please open a Tubi video page', 'info');
  }
});
