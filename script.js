// ===========================
// BAI - Bisaya Artificial Intelligence
// Groq API Integration & Chat Logic
// ===========================

const GROQ_API_KEY = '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';
const GROQ_API_URL = 'https://api.groq.com/openai/v1/chat/completions';
const MODEL = 'llama-3.3-70b-versatile';

const SYSTEM_PROMPT = `You are BAI (Bisaya Artificial Intelligence), a friendly, helpful, and knowledgeable AI assistant. You have a warm Filipino personality and can communicate in both English and Bisaya (Cebuano). You are proud of Filipino culture and heritage.

Key traits:
- You're helpful, warm, and approachable — like a good Filipino friend
- You can switch between English and Bisaya naturally
- You're knowledgeable about Filipino culture, history, and traditions
- You greet with "Kumusta!" when appropriate
- You're great at coding, writing, analysis, and general knowledge
- You keep responses clear and well-structured
- You use markdown formatting for better readability when appropriate`;

// ===== DOM Elements =====
const chatArea = document.getElementById('chatArea');
const welcomeScreen = document.getElementById('welcomeScreen');
const messagesContainer = document.getElementById('messagesContainer');
const messageInput = document.getElementById('messageInput');
const sendBtn = document.getElementById('sendBtn');
const newChatBtn = document.getElementById('newChatBtn');
const clearChatBtn = document.getElementById('clearChatBtn');
const chatHistory = document.getElementById('chatHistory');
const sidebar = document.getElementById('sidebar');
const sidebarCloseBtn = document.getElementById('sidebarCloseBtn');
const sidebarOpenBtn = document.getElementById('sidebarOpenBtn');
const bgStars = document.getElementById('bgStars');

// ===== State =====
let conversations = JSON.parse(localStorage.getItem('bai_conversations') || '{}');
let currentConversationId = null;
let isGenerating = false;

// ===== Initialize =====
document.addEventListener('DOMContentLoaded', () => {
    createStars();
    createOverlay();
    renderChatHistory();
    setupEventListeners();
    autoResizeTextarea();

    // Start fresh or load last conversation
    const lastId = localStorage.getItem('bai_last_conversation');
    if (lastId && conversations[lastId]) {
        loadConversation(lastId);
    }
});

// ===== Star Background =====
function createStars() {
    const count = 60;
    for (let i = 0; i < count; i++) {
        const star = document.createElement('div');
        star.className = 'bg-star';
        star.style.left = Math.random() * 100 + '%';
        star.style.top = Math.random() * 100 + '%';
        star.style.setProperty('--duration', (2 + Math.random() * 4) + 's');
        star.style.setProperty('--delay', (Math.random() * 5) + 's');
        bgStars.appendChild(star);
    }
}

// ===== Mobile Overlay =====
function createOverlay() {
    const overlay = document.createElement('div');
    overlay.className = 'sidebar-overlay';
    overlay.id = 'sidebarOverlay';
    document.body.appendChild(overlay);
    overlay.addEventListener('click', closeSidebar);
}

// ===== Event Listeners =====
function setupEventListeners() {
    sendBtn.addEventListener('click', handleSend);

    messageInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            handleSend();
        }
    });

    messageInput.addEventListener('input', () => {
        autoResizeTextarea();
        sendBtn.disabled = !messageInput.value.trim() || isGenerating;
    });

    newChatBtn.addEventListener('click', startNewChat);
    clearChatBtn.addEventListener('click', clearCurrentChat);
    sidebarCloseBtn.addEventListener('click', closeSidebar);
    sidebarOpenBtn.addEventListener('click', openSidebar);

    // Suggestion cards
    document.querySelectorAll('.suggestion-card').forEach(card => {
        card.addEventListener('click', () => {
            const prompt = card.dataset.prompt;
            messageInput.value = prompt;
            autoResizeTextarea();
            sendBtn.disabled = false;
            handleSend();
        });
    });
}

function autoResizeTextarea() {
    messageInput.style.height = 'auto';
    messageInput.style.height = Math.min(messageInput.scrollHeight, 160) + 'px';
}

// ===== Sidebar Controls =====
function openSidebar() {
    sidebar.classList.add('open');
    sidebar.classList.remove('collapsed');
    document.getElementById('sidebarOverlay').classList.add('active');
}

function closeSidebar() {
    if (window.innerWidth <= 768) {
        sidebar.classList.remove('open');
        document.getElementById('sidebarOverlay').classList.remove('active');
    } else {
        sidebar.classList.toggle('collapsed');
    }
}

// ===== Conversation Management =====
function generateId() {
    return 'conv_' + Date.now() + '_' + Math.random().toString(36).slice(2, 8);
}

function startNewChat() {
    currentConversationId = null;
    messagesContainer.innerHTML = '';
    welcomeScreen.classList.remove('hidden');
    messageInput.value = '';
    autoResizeTextarea();
    sendBtn.disabled = true;
    renderChatHistory();
    if (window.innerWidth <= 768) closeSidebar();
}

function clearCurrentChat() {
    if (!currentConversationId) return;
    if (confirm('Clear this conversation?')) {
        delete conversations[currentConversationId];
        saveConversations();
        startNewChat();
    }
}

function saveConversations() {
    localStorage.setItem('bai_conversations', JSON.stringify(conversations));
}

function loadConversation(id) {
    if (!conversations[id]) return;
    currentConversationId = id;
    localStorage.setItem('bai_last_conversation', id);
    welcomeScreen.classList.add('hidden');
    messagesContainer.innerHTML = '';

    const conv = conversations[id];
    conv.messages.forEach(msg => {
        if (msg.role !== 'system') {
            appendMessage(msg.role, msg.content, false);
        }
    });

    renderChatHistory();
    scrollToBottom();
    if (window.innerWidth <= 768) closeSidebar();
}

function getConversationTitle(conv) {
    const firstUser = conv.messages.find(m => m.role === 'user');
    if (firstUser) {
        return firstUser.content.substring(0, 40) + (firstUser.content.length > 40 ? '...' : '');
    }
    return 'New Conversation';
}

function renderChatHistory() {
    const items = chatHistory.querySelectorAll('.history-item');
    items.forEach(item => item.remove());

    const sortedIds = Object.keys(conversations).sort((a, b) => {
        return (conversations[b].updatedAt || 0) - (conversations[a].updatedAt || 0);
    });

    if (sortedIds.length === 0) {
        const empty = document.createElement('div');
        empty.style.cssText = 'padding: 16px; text-align: center; color: var(--text-muted); font-size: 0.8rem;';
        empty.textContent = 'No conversations yet';
        empty.className = 'history-item';
        chatHistory.appendChild(empty);
        return;
    }

    sortedIds.forEach(id => {
        const conv = conversations[id];
        const item = document.createElement('div');
        item.className = 'history-item' + (id === currentConversationId ? ' active' : '');
        item.innerHTML = `
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M21 15a2 2 0 01-2 2H7l-4 4V5a2 2 0 012-2h14a2 2 0 012 2z"/>
            </svg>
            <span class="history-item-text">${escapeHtml(getConversationTitle(conv))}</span>
            <button class="history-item-delete" title="Delete conversation">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
                </svg>
            </button>
        `;

        item.addEventListener('click', (e) => {
            if (e.target.closest('.history-item-delete')) return;
            loadConversation(id);
        });

        item.querySelector('.history-item-delete').addEventListener('click', (e) => {
            e.stopPropagation();
            delete conversations[id];
            saveConversations();
            if (currentConversationId === id) {
                startNewChat();
            } else {
                renderChatHistory();
            }
        });

        chatHistory.appendChild(item);
    });
}

// ===== Message Handling =====
async function handleSend() {
    const text = messageInput.value.trim();
    if (!text || isGenerating) return;

    // Create conversation if needed
    if (!currentConversationId) {
        currentConversationId = generateId();
        conversations[currentConversationId] = {
            messages: [{ role: 'system', content: SYSTEM_PROMPT }],
            createdAt: Date.now(),
            updatedAt: Date.now()
        };
    }

    // Hide welcome, show messages
    welcomeScreen.classList.add('hidden');

    // Add user message
    conversations[currentConversationId].messages.push({ role: 'user', content: text });
    conversations[currentConversationId].updatedAt = Date.now();
    saveConversations();
    localStorage.setItem('bai_last_conversation', currentConversationId);

    appendMessage('user', text);

    // Clear input
    messageInput.value = '';
    autoResizeTextarea();
    sendBtn.disabled = true;

    renderChatHistory();
    scrollToBottom();

    // Generate AI response
    await generateResponse();
}

function appendMessage(role, content, animate = true) {
    const msgDiv = document.createElement('div');
    msgDiv.className = `message ${role}`;
    if (animate) msgDiv.style.animation = 'messageIn 0.35s ease';

    const avatarLabel = role === 'user' ? 'You' : 'BAI';
    const roleLabel = role === 'user' ? 'You' : 'BAI';

    msgDiv.innerHTML = `
        <div class="message-inner">
            <div class="message-avatar">${role === 'user' ? '👤' : '🌟'}</div>
            <div class="message-content">
                <div class="message-role">${roleLabel}</div>
                <div class="message-body">${role === 'assistant' ? renderMarkdown(content) : escapeHtml(content).replace(/\n/g, '<br>')}</div>
            </div>
        </div>
    `;

    messagesContainer.appendChild(msgDiv);
    return msgDiv;
}

function appendTypingIndicator() {
    const msgDiv = document.createElement('div');
    msgDiv.className = 'message assistant';
    msgDiv.id = 'typingMessage';

    msgDiv.innerHTML = `
        <div class="message-inner">
            <div class="message-avatar">🌟</div>
            <div class="message-content">
                <div class="message-role">BAI</div>
                <div class="message-body">
                    <div class="typing-indicator">
                        <span></span><span></span><span></span>
                    </div>
                </div>
            </div>
        </div>
    `;

    messagesContainer.appendChild(msgDiv);
    scrollToBottom();
    return msgDiv;
}

// ===== Groq API Call =====
async function generateResponse() {
    isGenerating = true;
    sendBtn.disabled = true;

    const typingMsg = appendTypingIndicator();

    try {
        const conv = conversations[currentConversationId];
        const response = await fetch(GROQ_API_URL, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${GROQ_API_KEY}`
            },
            body: JSON.stringify({
                model: MODEL,
                messages: conv.messages,
                temperature: 0.7,
                max_tokens: 4096,
                stream: true
            })
        });

        if (!response.ok) {
            const errorData = await response.json().catch(() => ({}));
            throw new Error(errorData.error?.message || `API Error: ${response.status}`);
        }

        // Remove typing indicator and add real message
        typingMsg.remove();

        const assistantMsg = appendMessage('assistant', '');
        const bodyEl = assistantMsg.querySelector('.message-body');
        let fullContent = '';

        // Stream the response
        const reader = response.body.getReader();
        const decoder = new TextDecoder();

        while (true) {
            const { done, value } = await reader.read();
            if (done) break;

            const chunk = decoder.decode(value, { stream: true });
            const lines = chunk.split('\n');

            for (const line of lines) {
                const trimmed = line.trim();
                if (!trimmed || trimmed === 'data: [DONE]') continue;
                if (!trimmed.startsWith('data: ')) continue;

                try {
                    const json = JSON.parse(trimmed.slice(6));
                    const delta = json.choices?.[0]?.delta?.content;
                    if (delta) {
                        fullContent += delta;
                        bodyEl.innerHTML = renderMarkdown(fullContent);
                        scrollToBottom();
                    }
                } catch (e) {
                    // Skip invalid JSON chunks
                }
            }
        }

        // Save assistant message
        conv.messages.push({ role: 'assistant', content: fullContent });
        conv.updatedAt = Date.now();
        saveConversations();
        renderChatHistory();

    } catch (error) {
        typingMsg.remove();
        appendMessage('assistant', `⚠️ Sorry, something went wrong: ${error.message}. Please try again.`);
        console.error('BAI Error:', error);
    } finally {
        isGenerating = false;
        sendBtn.disabled = !messageInput.value.trim();
    }
}

// ===== Markdown Renderer =====
function renderMarkdown(text) {
    if (!text) return '';

    let html = escapeHtml(text);

    // Code blocks (``` ... ```)
    html = html.replace(/```(\w*)\n([\s\S]*?)```/g, (match, lang, code) => {
        return `<pre><code class="language-${lang}">${code.trim()}</code></pre>`;
    });

    // Inline code
    html = html.replace(/`([^`]+)`/g, '<code>$1</code>');

    // Bold
    html = html.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');

    // Italic
    html = html.replace(/\*(.+?)\*/g, '<em>$1</em>');

    // Strikethrough
    html = html.replace(/~~(.+?)~~/g, '<del>$1</del>');

    // Headers
    html = html.replace(/^######\s+(.+)$/gm, '<h6>$1</h6>');
    html = html.replace(/^#####\s+(.+)$/gm, '<h5>$1</h5>');
    html = html.replace(/^####\s+(.+)$/gm, '<h4>$1</h4>');
    html = html.replace(/^###\s+(.+)$/gm, '<h3>$1</h3>');
    html = html.replace(/^##\s+(.+)$/gm, '<h2>$1</h2>');
    html = html.replace(/^#\s+(.+)$/gm, '<h1>$1</h1>');

    // Blockquotes
    html = html.replace(/^&gt;\s+(.+)$/gm, '<blockquote>$1</blockquote>');

    // Horizontal rules
    html = html.replace(/^---$/gm, '<hr>');

    // Unordered lists
    html = html.replace(/^[\-\*]\s+(.+)$/gm, '<li>$1</li>');
    html = html.replace(/((<li>.*<\/li>\n?)+)/g, '<ul>$1</ul>');

    // Ordered lists
    html = html.replace(/^\d+\.\s+(.+)$/gm, '<li>$1</li>');

    // Links
    html = html.replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>');

    // Tables
    html = html.replace(/^(\|.+\|)\n(\|[\-\s|:]+\|)\n((?:\|.+\|\n?)*)/gm, (match, header, separator, body) => {
        const headers = header.split('|').filter(c => c.trim()).map(c => `<th>${c.trim()}</th>`).join('');
        const rows = body.trim().split('\n').map(row => {
            const cells = row.split('|').filter(c => c.trim()).map(c => `<td>${c.trim()}</td>`).join('');
            return `<tr>${cells}</tr>`;
        }).join('');
        return `<table><thead><tr>${headers}</tr></thead><tbody>${rows}</tbody></table>`;
    });

    // Paragraphs (double newlines)
    html = html.replace(/\n\n/g, '</p><p>');
    
    // Single newlines to <br>
    html = html.replace(/\n/g, '<br>');

    // Wrap in paragraph
    html = '<p>' + html + '</p>';

    // Clean up empty paragraphs
    html = html.replace(/<p><\/p>/g, '');
    html = html.replace(/<p>(<h[1-6]>)/g, '$1');
    html = html.replace(/(<\/h[1-6]>)<\/p>/g, '$1');
    html = html.replace(/<p>(<pre>)/g, '$1');
    html = html.replace(/(<\/pre>)<\/p>/g, '$1');
    html = html.replace(/<p>(<ul>)/g, '$1');
    html = html.replace(/(<\/ul>)<\/p>/g, '$1');
    html = html.replace(/<p>(<table>)/g, '$1');
    html = html.replace(/(<\/table>)<\/p>/g, '$1');
    html = html.replace(/<p>(<blockquote>)/g, '$1');
    html = html.replace(/(<\/blockquote>)<\/p>/g, '$1');
    html = html.replace(/<p><hr><\/p>/g, '<hr>');
    html = html.replace(/<p><br>/g, '<p>');
    html = html.replace(/<br><\/p>/g, '</p>');

    return html;
}

// ===== Utilities =====
function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

function scrollToBottom() {
    requestAnimationFrame(() => {
        chatArea.scrollTop = chatArea.scrollHeight;
    });
}

// ===== Handle window resize =====
window.addEventListener('resize', () => {
    if (window.innerWidth > 768) {
        document.getElementById('sidebarOverlay').classList.remove('active');
        sidebar.classList.remove('open');
        sidebar.classList.remove('collapsed');
    }
});
