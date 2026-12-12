(() => {
  const input = document.getElementById('searchInput');
  const clearButton = document.getElementById('clearButton');
  const suggestionList = document.getElementById('suggestionList');
  const resultMeta = document.getElementById('resultMeta');
  const statusMessage = document.getElementById('statusMessage');
  const historyList = document.getElementById('historyList');

  const USER_KEY = 'prefixpulse_user_id';
  let userId = localStorage.getItem(USER_KEY);
  if (!userId) {
    userId = window.crypto && typeof window.crypto.randomUUID === 'function'
      ? window.crypto.randomUUID()
      : `user-${Date.now()}-${Math.random().toString(16).slice(2)}`;
    localStorage.setItem(USER_KEY, userId);
  }

  let activeIndex = -1;
  let latestController = null;
  let latestSuggestions = [];

  function makeEmptyState(message) {
    suggestionList.replaceChildren();
    const item = document.createElement('li');
    item.className = 'empty-state';
    item.textContent = message;
    suggestionList.appendChild(item);
    activeIndex = -1;
  }

  function highlightPrefix(word, prefix) {
    const normalizedPrefix = prefix.toLocaleLowerCase();
    const normalizedWord = word.toLocaleLowerCase();
    const start = document.createElement('span');
    const match = document.createElement('span');
    const end = document.createElement('span');

    if (normalizedWord.startsWith(normalizedPrefix)) {
      start.textContent = word.slice(0, prefix.length);
      start.className = 'suggestion-prefix';
      end.textContent = word.slice(prefix.length);
      const wrapper = document.createElement('span');
      wrapper.append(start, end);
      return wrapper;
    }
    match.textContent = word;
    return match;
  }

  function renderSuggestions(suggestions, prefix) {
    suggestionList.replaceChildren();
    latestSuggestions = suggestions;
    activeIndex = -1;

    if (!suggestions.length) {
      makeEmptyState('No matching words found. Try another prefix.');
      return;
    }

    suggestions.forEach((suggestion, index) => {
      const item = document.createElement('li');
      item.className = 'suggestion-item';
      item.setAttribute('role', 'option');

      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'suggestion-button';
      button.dataset.index = String(index);

      const word = document.createElement('span');
      word.className = 'suggestion-word';
      word.appendChild(highlightPrefix(suggestion.word, prefix));

      const meta = document.createElement('span');
      meta.className = 'suggestion-meta';
      if (suggestion.personalized) {
        const badge = document.createElement('span');
        badge.className = 'personal-badge';
        badge.textContent = 'FOR YOU';
        meta.appendChild(badge);
      }
      const frequency = document.createElement('span');
      frequency.textContent = `${suggestion.frequency.toLocaleString()} searches`;
      meta.appendChild(frequency);

      button.append(word, meta);
      button.addEventListener('click', () => selectSuggestion(suggestion.word));
      item.appendChild(button);
      suggestionList.appendChild(item);
    });
  }

  async function fetchSuggestions() {
    const prefix = input.value.trim();
    if (!prefix) {
      if (latestController) latestController.abort();
      resultMeta.textContent = 'Waiting for input';
      statusMessage.textContent = 'Type at least one character to begin.';
      makeEmptyState('Your suggestions will appear here.');
      return;
    }

    if (latestController) latestController.abort();
    latestController = new AbortController();
    resultMeta.textContent = 'Searching…';

    try {
      const params = new URLSearchParams({ prefix, user_id: userId });
      const response = await fetch(`/api/suggest?${params}`, {
        signal: latestController.signal
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Suggestion request failed.');

      renderSuggestions(data.suggestions, prefix);
      resultMeta.textContent = `${data.suggestions.length} of ${data.match_count} matches`;
      statusMessage.textContent = data.suggestions.length
        ? 'Select a suggestion to save it to your personal search history.'
        : 'No match found for this prefix.';
    } catch (error) {
      if (error.name === 'AbortError') return;
      resultMeta.textContent = 'Unavailable';
      statusMessage.textContent = error.message;
      makeEmptyState('Could not load suggestions. Check that the server is running.');
    }
  }

  async function loadHistory() {
    try {
      const params = new URLSearchParams({ user_id: userId });
      const response = await fetch(`/api/history?${params}`);
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Could not load history.');
      renderHistory(data.history || []);
    } catch (_error) {
      historyList.textContent = 'Recent selections are temporarily unavailable.';
    }
  }

  function renderHistory(history) {
    historyList.replaceChildren();
    if (!history.length) {
      const empty = document.createElement('span');
      empty.className = 'history-empty';
      empty.textContent = 'No selections yet. Try choosing a suggestion.';
      historyList.appendChild(empty);
      return;
    }

    history.forEach((word) => {
      const chip = document.createElement('button');
      chip.type = 'button';
      chip.className = 'history-chip';
      chip.textContent = word;
      chip.addEventListener('click', () => {
        input.value = word;
        fetchSuggestions();
        input.focus();
      });
      historyList.appendChild(chip);
    });
  }

  async function selectSuggestion(word) {
    input.value = word;
    statusMessage.textContent = `Selected “${word}”. Saving to your history…`;
    try {
      const response = await fetch('/api/select', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ user_id: userId, word })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Could not save selection.');
      renderHistory(data.history || []);
      statusMessage.textContent = `“${word}” was added to your recent selections.`;
      await fetchSuggestions();
    } catch (error) {
      statusMessage.textContent = error.message;
    }
  }

  input.addEventListener('input', fetchSuggestions);
  clearButton.addEventListener('click', () => {
    input.value = '';
    input.focus();
    fetchSuggestions();
  });

  input.addEventListener('keydown', (event) => {
    const buttons = Array.from(suggestionList.querySelectorAll('.suggestion-button'));
    if (event.key === 'ArrowDown' && buttons.length) {
      event.preventDefault();
      activeIndex = (activeIndex + 1) % buttons.length;
    } else if (event.key === 'ArrowUp' && buttons.length) {
      event.preventDefault();
      activeIndex = (activeIndex - 1 + buttons.length) % buttons.length;
    } else if (event.key === 'Enter' && latestSuggestions.length) {
      event.preventDefault();
      const selected = activeIndex >= 0 ? latestSuggestions[activeIndex] : latestSuggestions[0];
      selectSuggestion(selected.word);
      return;
    } else if (event.key === 'Escape') {
      input.value = '';
      fetchSuggestions();
      return;
    } else {
      return;
    }

    buttons.forEach((button, index) => {
      button.classList.toggle('active', index === activeIndex);
    });
  });

  loadHistory();
})();
