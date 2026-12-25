chrome.action.onClicked.addListener(async (tab) => {
  if (!tab.id) return;
  const tabId = tab.id;
  try {
    await chrome.scripting.executeScript({ target: { tabId }, files: ['picker.js'] });
    await chrome.action.setBadgeText({ tabId, text: '' });
    await chrome.action.setTitle({ tabId, title: 'WhyState: inspect a control' });
  } catch (error) {
    console.warn('WhyState cannot inspect this tab', error.message);
    await chrome.action.setBadgeText({ tabId, text: '!' });
    await chrome.action.setTitle({ tabId, title: 'Open a regular web page to use WhyState.' });
  }
});
