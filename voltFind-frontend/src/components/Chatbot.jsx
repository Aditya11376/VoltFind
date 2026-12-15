import React, { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  MessageSquare, X, Send, Bot, User, Sparkles, 
  RotateCcw, Maximize2, Minimize2, MapPin, 
  Copy, Check,
  AlertCircle, RefreshCw, Navigation
} from 'lucide-react';
import { sendChatMessage } from '../services/ChatService';
import { getUserLocation } from '../utils/Geolocation.jsx';
import { getApiEndpoint } from '../utils/apiConfig.js';

const QUICK_SUGGESTIONS = [
  { label: '⚡ Find Nearest Fast Charger', query: 'Find the nearest DC fast charging station around my current location' },
  { label: '🔌 Compatible Connectors', query: 'Which charging stations support CCS2 and Type 2 connectors?' },
  { label: '🔋 Battery Range Care', query: 'What are the best tips to extend EV battery lifespan and range?' },
  { label: '💳 Charging Tariffs & Costs', query: 'What is the average cost per kWh for fast and slow charging?' },
  { label: '🗺️ Route Navigation', query: 'How does live route planning and turn-by-turn navigation work in VoltFind?' }
];

let messageCounter = 0;
function createMessageId(prefix) {
  messageCounter += 1;
  return `${prefix}-${Date.now()}-${messageCounter}`;
}

export default function Chatbot() {
  const [isOpen, setIsOpen] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);
  const [input, setInput] = useState('');
  const [copiedIndex, setCopiedIndex] = useState(null);
  const [hasPromptedBanner, setHasPromptedBanner] = useState(true);
  const [lastFailedQuery, setLastFailedQuery] = useState(null);
  const navigate = useNavigate();

  const [messages, setMessages] = useState(() => {
    const saved = sessionStorage.getItem('voltfind_chat_history');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      } catch (e) {
        console.warn(e);
      }
    }
    return [
      {
        id: 'welcome-msg',
        sender: 'bot',
        text: '⚡ Hello! I am **VoltBot**, your dynamic EV Assistant. Ask me anything in any language — find nearest stations, check charging speeds, get route guidance, or troubleshoot!',
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        action: { label: 'Explore Live Map 🗺️', path: '/stations' }
      }
    ];
  });

  const [loading, setLoading] = useState(false);
  const messagesEndRef = useRef(null);
  const inputRef = useRef(null);

  // Save conversation state
  useEffect(() => {
    sessionStorage.setItem('voltfind_chat_history', JSON.stringify(messages));
  }, [messages]);

  const scrollToBottom = (smooth = true) => {
    messagesEndRef.current?.scrollIntoView({ behavior: smooth ? 'smooth' : 'auto' });
  };

  useEffect(() => {
    if (isOpen) {
      scrollToBottom(false);
      const timer = setTimeout(() => inputRef.current?.focus(), 150);
      return () => clearTimeout(timer);
    }
  }, [isOpen]);

  useEffect(() => {
    if (isOpen) {
      scrollToBottom(true);
    }
  }, [messages, loading, isOpen]);

  const handleOpen = () => {
    setIsOpen(true);
    setHasPromptedBanner(false);
  };

  const handleClose = () => {
    setIsOpen(false);
  };

  const handleClearHistory = () => {
    const welcome = [
      {
        id: createMessageId('welcome-reset'),
        sender: 'bot',
        text: '🔄 Conversation reset. What would you like to ask or explore now?',
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        action: { label: 'Explore Live Map 🗺️', path: '/stations' }
      }
    ];
    setMessages(welcome);
    sessionStorage.removeItem('voltfind_chat_history');
    setLastFailedQuery(null);
    setInput('');
  };

  const handleCopy = (text, idx) => {
    if (typeof text !== 'string') return;
    if (navigator?.clipboard?.writeText) {
      navigator.clipboard.writeText(text)
        .then(() => {
          setCopiedIndex(idx);
          setTimeout(() => setCopiedIndex(null), 2000);
        })
        .catch((err) => {
          console.warn("Clipboard copy error:", err);
        });
    }
  };

  const processMessage = async (userText, options = {}) => {
    if (!userText.trim() || loading) return;

    const { isRetry = false } = options;
    const queryText = userText.trim();
    const timeString = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const historyForRequest = isRetry
      ? messages.filter((m) => !m.isError)
      : messages;

    if (isRetry) {
      setMessages((prev) => prev.filter((m) => !m.isError));
    } else {
      const userMsgObj = {
        id: createMessageId('user'),
        sender: 'user',
        text: queryText,
        time: timeString
      };
      setMessages(prev => [...prev, userMsgObj]);
      setInput('');
    }
    setLoading(true);
    setLastFailedQuery(null);

    try {
      const userLocation = await getUserLocation(3000);
      const result = await sendChatMessage(queryText, historyForRequest, userLocation);

      let botReplyText = '';
      if (typeof result === 'string') {
        try {
          const parsed = JSON.parse(result);
          botReplyText = parsed.reply || result;
        } catch {
          botReplyText = result;
        }
      } else if (result && typeof result === 'object') {
        botReplyText = result.reply || JSON.stringify(result);
      }

      setMessages(prev => [
        ...prev,
        {
          id: createMessageId('bot'),
          sender: 'bot',
          text: botReplyText,
          action: result?.action,
          stations: result?.stations,
          time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        }
      ]);
    } catch (err) {
      console.error("Chat backend error:", err);
      setLastFailedQuery(queryText);

      let errorMessageText = '';
      if (err?.status === 429 || (typeof err?.message === 'string' && (err.message.includes('Limit exceeded') || err.message.includes('rate limit') || err.message.includes('RateLimit')))) {
        errorMessageText = `⚠️ **Rate Limit Exceeded:**\nYou have sent too many requests in a short period. Please wait a moment before sending another message.`;
      } else if (err?.status && err.status >= 400 && err.status < 500) {
        errorMessageText = `⚠️ **Request Notice (${err.status}):**\n${err.message || 'The server could not process this query.'}`;
      } else if (err?.isNetworkError || (typeof err?.message === 'string' && err.message.includes('Network error'))) {
        errorMessageText = `⚠️ **Backend Connection Issue:**\nCould not reach the AI backend endpoint (\`${getApiEndpoint('/chat')}\`).\n\n*Please ensure your Spring Boot server is running to process live dynamic AI requests.*`;
      } else {
        errorMessageText = `⚠️ **AI Service Notice:**\n${err?.message || 'Could not communicate with the AI backend service.'}`;
      }

      setMessages(prev => [
        ...prev,
        {
          id: createMessageId('bot-error'),
          sender: 'bot',
          isError: true,
          text: errorMessageText,
          time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        }
      ]);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    processMessage(input);
  };

  const handleQuickSuggestion = (query) => {
    processMessage(query);
  };

  const renderInlineMarkdown = (inlineText) => {
    if (!inlineText) return null;
    const tokenRegex = /(\*\*\*(?:(?!\*\*\*).)+\*\*\*|\*\*(?:(?!\*\*).)+\*\*|`[^`\n]+`|\*[^*\n]+\*|\[[^\]\n]+\]\(https?:\/\/[^)\s]+\))/g;
    const parts = inlineText.split(tokenRegex);

    return parts.map((part, partIdx) => {
      if (!part) return null;
      if (part.startsWith('***') && part.endsWith('***') && part.length > 6) {
        return <strong key={partIdx} className="text-amber-300 font-semibold italic">{part.slice(3, -3)}</strong>;
      }
      if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
        return <strong key={partIdx} className="text-amber-300 font-semibold">{renderInlineMarkdown(part.slice(2, -2))}</strong>;
      }
      if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
        return <code key={partIdx} className="bg-[#222] px-1 py-0.5 rounded text-amber-400 font-mono text-[11px]">{part.slice(1, -1)}</code>;
      }
      if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
        return <em key={partIdx} className="italic text-neutral-200">{part.slice(1, -1)}</em>;
      }
      const linkMatch = part.match(/^\[([^\]\n]+)\]\((https?:\/\/[^)\s]+)\)$/);
      if (linkMatch) {
        return (
          <a
            key={partIdx}
            href={linkMatch[2]}
            target="_blank"
            rel="noopener noreferrer"
            className="text-amber-400 underline hover:text-amber-300"
          >
            {linkMatch[1]}
          </a>
        );
      }
      return <span key={partIdx}>{part}</span>;
    });
  };

  const renderFormattedText = (text) => {
    if (!text || typeof text !== 'string') return null;
    const lines = text.split('\n');
    
    return lines.map((line, lineIdx) => {
      const trimmed = line.trim();
      
      // Horizontal rule (--- or ***)
      if (trimmed === '---' || trimmed === '***' || trimmed === '___') {
        return <hr key={lineIdx} className="my-2 border-neutral-800/80" />;
      }

      // Markdown Headers (###, ##, #)
      if (trimmed.startsWith('#')) {
        const headerText = trimmed.replace(/^#+\s*/, '');
        return (
          <div key={lineIdx} className="mt-3 mb-1 text-xs font-bold text-amber-400 border-b border-neutral-800/60 pb-1">
            {renderInlineMarkdown(headerText)}
          </div>
        );
      }

      // Numbered list (1. ..., 2. ...)
      const numMatch = trimmed.match(/^(\d+)\.\s+(.*)$/);
      if (numMatch) {
        return (
          <div key={lineIdx} className="leading-relaxed my-1 flex items-start gap-2 pl-1">
            <span className="text-amber-400 font-bold shrink-0">{numMatch[1]}.</span>
            <p className="flex-1 text-neutral-200">{renderInlineMarkdown(numMatch[2])}</p>
          </div>
        );
      }

      // Bullet points (*, -, •)
      const isBullet = trimmed.startsWith('* ') || trimmed.startsWith('- ') || trimmed.startsWith('• ');
      const cleanLine = isBullet ? trimmed.replace(/^(\*|-|•)\s*/, '') : line;

      return (
        <div 
          key={lineIdx} 
          className={`${line === '' ? 'h-2' : 'leading-relaxed my-1'} ${isBullet ? 'flex items-start gap-2 pl-2' : ''}`}
        >
          {isBullet && <span className="text-amber-400 font-bold shrink-0 mt-0.5">•</span>}
          <p className="flex-1 text-neutral-200">
            {renderInlineMarkdown(cleanLine)}
          </p>
        </div>
      );
    });
  };

  return (
    <div className="fixed bottom-5 right-5 z-50">
      {!isOpen && (
        <div className="relative flex items-center group">
          {hasPromptedBanner && (
            <div 
              onClick={handleOpen}
              className="hidden sm:flex items-center gap-2 mr-3 px-3.5 py-2 bg-[#121212] border border-amber-500/40 text-neutral-200 text-xs font-semibold rounded-2xl shadow-2xl cursor-pointer hover:border-amber-400 transition-all duration-300"
            >
              <Sparkles className="w-3.5 h-3.5 text-amber-400" />
              <span>Ask AI EV Copilot</span>
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
            </div>
          )}

          <button
            onClick={handleOpen}
            className="relative w-14 h-14 sm:w-16 sm:h-16 bg-gradient-to-tr from-amber-500 to-amber-400 text-black rounded-full shadow-2xl shadow-amber-500/30 flex items-center justify-center transition-all duration-300 hover:scale-110 active:scale-95 cursor-pointer"
            aria-label="Open EV Assistant"
          >
            <div className="absolute inset-0 rounded-full bg-amber-400 animate-ping opacity-20 pointer-events-none" />
            <MessageSquare className="w-6 h-6 sm:w-7 sm:h-7 fill-current" />
            <span className="absolute top-1 right-1 w-3.5 h-3.5 bg-emerald-500 border-2 border-[#0a0a0a] rounded-full"></span>
          </button>
        </div>
      )}

      {isOpen && (
        <div 
          className={`bg-[#111111]/95 backdrop-blur-xl border border-neutral-800/90 rounded-3xl shadow-2xl shadow-black/80 flex flex-col overflow-hidden transition-all duration-300 animate-in fade-in slide-in-from-bottom-6 ${
            isExpanded 
              ? 'w-[calc(100vw-2rem)] sm:w-[480px] h-[85vh] sm:h-[640px]' 
              : 'w-[calc(100vw-2rem)] sm:w-96 h-[80vh] sm:h-[540px]'
          }`}
        >
          <div className="px-4 py-3.5 bg-[#181818] border-b border-neutral-800/80 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="relative w-9 h-9 rounded-2xl bg-gradient-to-tr from-amber-500/20 to-amber-400/10 border border-amber-500/30 flex items-center justify-center text-amber-400 shadow-inner">
                <Bot className="w-5 h-5" />
                <span className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 bg-emerald-500 rounded-full border border-[#181818] animate-pulse"></span>
              </div>
              <div>
                <div className="flex items-center gap-1.5">
                  <h3 className="text-xs sm:text-sm font-black text-white tracking-wide">VoltBot AI</h3>
                  <span className="px-1.5 py-0.5 text-[9px] font-extrabold uppercase bg-amber-500/10 border border-amber-500/20 text-amber-400 rounded-md">
                    Dynamic
                  </span>
                </div>
                <p className="text-[10px] text-neutral-400 flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span> Live Backend & GPS Ready
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1 text-neutral-400">
              <button
                onClick={handleClearHistory}
                title="Reset Conversation"
                className="p-1.5 hover:text-white hover:bg-neutral-800 rounded-xl transition cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>

              <button
                onClick={() => setIsExpanded(!isExpanded)}
                title={isExpanded ? "Minimize size" : "Expand size"}
                className="hidden sm:block p-1.5 hover:text-white hover:bg-neutral-800 rounded-xl transition cursor-pointer"
              >
                {isExpanded ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
              </button>

              <button
                onClick={handleClose}
                title="Close chat"
                className="p-1.5 text-neutral-400 hover:text-white hover:bg-neutral-800 rounded-xl transition cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="flex-1 p-4 overflow-y-auto space-y-4 bg-[#0a0a0a]/90 text-xs custom-scrollbar select-text">
            {messages.map((msg, index) => {
              const isUser = msg.sender === 'user';
              return (
                <div
                  key={msg.id || index}
                  className={`flex items-start gap-2.5 ${isUser ? 'flex-row-reverse' : 'flex-row'}`}
                >
                  <div 
                    className={`w-7 h-7 rounded-xl flex items-center justify-center shrink-0 shadow-sm ${
                      isUser 
                        ? 'bg-gradient-to-br from-amber-500 to-amber-400 text-black font-bold' 
                        : msg.isError 
                          ? 'bg-rose-500/20 border border-rose-500/40 text-rose-400' 
                          : 'bg-[#181818] border border-neutral-800 text-amber-400'
                    }`}
                  >
                    {isUser ? <User className="w-3.5 h-3.5" /> : msg.isError ? <AlertCircle className="w-3.5 h-3.5" /> : <Bot className="w-3.5 h-3.5" />}
                  </div>

                  <div className={`max-w-[82%] sm:max-w-[78%] flex flex-col ${isUser ? 'items-end' : 'items-start'}`}>
                    <div 
                      className={`relative group px-3.5 py-2.5 rounded-2xl text-xs leading-relaxed shadow-md ${
                        isUser 
                          ? 'bg-gradient-to-r from-amber-500 to-amber-400 text-black font-medium rounded-tr-none' 
                          : msg.isError
                            ? 'bg-[#1a0f0f] border border-rose-900/50 text-rose-200 rounded-tl-none'
                            : 'bg-[#161616] border border-neutral-800/80 text-neutral-300 rounded-tl-none'
                      }`}
                    >
                      {isUser ? msg.text : renderFormattedText(msg.text)}

                      {!isUser && msg.stations && msg.stations.length > 0 && (
                        <div className="mt-3 space-y-2 pt-2 border-t border-neutral-800">
                          {msg.stations.map((st, sIdx) => (
                            <div key={sIdx} className="p-2.5 bg-[#121212] border border-neutral-800 rounded-xl flex items-center justify-between gap-2">
                              <div>
                                <p className="font-bold text-white text-[11px]">{st.name}</p>
                                <p className="text-[10px] text-neutral-400">{st.distance || 'Nearby'} • {st.speed || 'Fast DC'}</p>
                              </div>
                              <button
                                onClick={() => {
                                  const stId = st?.id || st?.ID;
                                  if (stId) {
                                    navigate(`/stations/${stId}`);
                                  } else {
                                    navigate('/stations');
                                  }
                                  handleClose();
                                }}
                                className="px-2.5 py-1 bg-amber-500 hover:bg-amber-400 text-black font-bold text-[10px] rounded-lg flex items-center gap-1 shrink-0 cursor-pointer"
                              >
                                <Navigation className="w-3 h-3" /> Route
                              </button>
                            </div>
                          ))}
                        </div>
                      )}

                      {!isUser && msg.action && (
                        <div className="mt-3 pt-2 border-t border-neutral-800/80">
                          <button
                            onClick={() => {
                              if (msg.action?.path) {
                                navigate(msg.action.path);
                              }
                              handleClose();
                            }}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-amber-500 hover:bg-amber-400 text-black font-extrabold text-[11px] rounded-xl shadow-md transition cursor-pointer"
                          >
                            <MapPin className="w-3 h-3" />
                            {msg.action.label}
                          </button>
                        </div>
                      )}

                      {!isUser && msg.isError && lastFailedQuery && (
                        <div className="mt-2.5 pt-2 border-t border-rose-900/40">
                          <button
                            onClick={() => processMessage(lastFailedQuery, { isRetry: true })}
                            className="inline-flex items-center gap-1.5 px-3 py-1 bg-rose-500/20 hover:bg-rose-500/30 text-rose-300 font-bold text-[10px] rounded-lg border border-rose-500/40 transition cursor-pointer"
                          >
                            <RefreshCw className="w-3 h-3" /> Retry Request
                          </button>
                        </div>
                      )}

                      {!isUser && !msg.isError && (
                        <button
                          onClick={() => handleCopy(msg.text, index)}
                          className="absolute -bottom-2 -right-2 p-1 bg-[#222222] border border-neutral-700 text-neutral-400 hover:text-white rounded-lg opacity-0 group-hover:opacity-100 transition shadow-sm cursor-pointer"
                          title="Copy response"
                        >
                          {copiedIndex === index ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                        </button>
                      )}
                    </div>

                    <span className="text-[10px] text-neutral-600 mt-1 px-1">
                      {msg.time}
                    </span>
                  </div>
                </div>
              );
            })}

            {loading && (
              <div className="flex items-start gap-2.5">
                <div className="w-7 h-7 rounded-xl bg-[#181818] border border-neutral-800 text-amber-400 flex items-center justify-center shrink-0">
                  <Bot className="w-3.5 h-3.5" />
                </div>
                <div className="bg-[#161616] border border-neutral-800/80 px-4 py-3 rounded-2xl rounded-tl-none text-neutral-400 flex items-center gap-1.5 font-mono">
                  <span className="w-1.5 h-1.5 bg-amber-500 rounded-full animate-bounce"></span>
                  <span className="w-1.5 h-1.5 bg-amber-500 rounded-full animate-bounce [animation-delay:0.2s]"></span>
                  <span className="w-1.5 h-1.5 bg-amber-500 rounded-full animate-bounce [animation-delay:0.4s]"></span>
                  <span className="text-[10px] text-neutral-500 ml-1">AI generating reply...</span>
                </div>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          <div className="px-3 py-2 bg-[#141414] border-t border-neutral-800/80 flex flex-wrap items-center gap-1.5">
            {QUICK_SUGGESTIONS.map((item, i) => (
              <button
                key={i}
                onClick={() => handleQuickSuggestion(item.query)}
                disabled={loading}
                className="text-[10.5px] px-2.5 py-1 bg-[#1a1a1a] hover:bg-amber-500/10 border border-neutral-800 hover:border-amber-500/30 text-neutral-300 hover:text-amber-400 rounded-xl transition cursor-pointer disabled:opacity-50"
              >
                {item.label}
              </button>
            ))}
          </div>

          <form onSubmit={handleSubmit} className="p-3 bg-[#181818] border-t border-neutral-800/80 flex items-center gap-2">
            <input
              ref={inputRef}
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask anything (e.g. Find fast chargers near me)..."
              className="flex-1 bg-[#101010] border border-neutral-800 rounded-xl px-3.5 py-2.5 text-xs text-white placeholder-neutral-500 focus:outline-none focus:border-amber-500 transition"
              disabled={loading}
            />
            <button
              type="submit"
              disabled={loading || !input.trim()}
              className="p-2.5 bg-gradient-to-tr from-amber-500 to-amber-400 hover:brightness-110 disabled:opacity-30 disabled:cursor-not-allowed text-black font-bold rounded-xl transition shadow-md shadow-amber-500/20 cursor-pointer"
              title="Send message"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      )}
    </div>
  );
}

