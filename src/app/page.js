'use client';

import { useState, useEffect, useRef } from 'react';
import ReactMarkdown from 'react-markdown';

export default function Home() {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);
  const messagesEndRef = useRef(null);

  // 1. Load messages from localStorage on mount
  useEffect(() => {
    const savedMessages = localStorage.getItem('ollama-chat-history');
    if (savedMessages) {
      try {
        setMessages(JSON.parse(savedMessages));
      } catch (e) {
        console.error('Failed to parse chat history', e);
      }
    }
  }, []);

  // 2. Save messages to localStorage when they change
  const saveMessages = (updatedMessages) => {
    localStorage.setItem('ollama-chat-history', JSON.stringify(updatedMessages));
  };

  // 3. Scroll to bottom
  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, isLoading]);

  // 4. Handle send message
  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!input.trim() || isLoading) return;

    const userPrompt = input.trim();
    setInput('');
    setError(null);
    setIsLoading(true);

    const userMessage = { role: 'user', content: userPrompt };
    const updatedMessages = [...messages, userMessage];
    
    // Add user message immediately
    setMessages(updatedMessages);
    saveMessages(updatedMessages);

    // Add empty assistant message placeholder to stream into
    const assistantPlaceholder = { role: 'assistant', content: '' };
    setMessages((prev) => [...prev, assistantPlaceholder]);

    try {
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ messages: updatedMessages }),
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error || `HTTP error! status: ${response.status}`);
      }

      if (!response.body) {
        throw new Error('Response body is null. Streaming is not supported by the backend.');
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let done = false;
      let assistantResponse = '';

      while (!done) {
        const { value, done: doneReading } = await reader.read();
        done = doneReading;
        if (value) {
          const chunk = decoder.decode(value, { stream: !done });
          assistantResponse += chunk;

          setMessages((prev) => {
            const next = [...prev];
            if (next.length > 0) {
              next[next.length - 1] = { role: 'assistant', content: assistantResponse };
            }
            return next;
          });
        }
      }

      // Final save of history
      setMessages((prev) => {
        saveMessages(prev);
        return prev;
      });

    } catch (err) {
      console.error('Streaming error:', err);
      setError(
        'Could not connect to the Ollama server. Make sure Ollama is running (`ollama serve`), the `qwen2.5-coder:latest` model is downloaded (`ollama pull qwen2.5-coder:latest`), and the LANGFUSE backend is accessible.'
      );
      
      // Remove the last assistant placeholder message because it failed
      setMessages((prev) => {
        const cleaned = prev.slice(0, -1);
        saveMessages(cleaned);
        return cleaned;
      });
    } finally {
      setIsLoading(false);
    }
  };

  // 5. Clear Chat History
  const clearChat = () => {
    if (window.confirm('Are you sure you want to clear your conversation history?')) {
      setMessages([]);
      localStorage.removeItem('ollama-chat-history');
      setError(null);
    }
  };

  // 6. Custom Markdown Components for Code Blocks
  const markdownComponents = {
    code({ children, className, ...props }) {
      const match = /language-(\w+)/.exec(className || '');
      if (match) {
        return (
          <div className="my-4 overflow-hidden rounded-lg border border-slate-800 bg-slate-900 shadow-lg">
            <div className="flex items-center justify-between bg-slate-950 px-4 py-2 text-xs text-slate-400 font-mono border-b border-slate-800 select-none">
              <span className="uppercase font-semibold tracking-wider text-slate-500">{match[1]}</span>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard.writeText(String(children).replace(/\n$/, ''));
                }}
                className="flex items-center gap-1 hover:text-slate-200 transition-colors cursor-pointer"
              >
                Copy
              </button>
            </div>
            <pre className="p-4 overflow-x-auto text-sm font-mono text-slate-100 bg-slate-900 leading-relaxed scrollbar-thin">
              <code className={className} {...props}>
                {children}
              </code>
            </pre>
          </div>
        );
      }
      return (
        <code className="bg-slate-800/80 border border-slate-700/50 rounded px-1.5 py-0.5 text-rose-300 font-mono text-xs break-words" {...props}>
          {children}
        </code>
      );
    },
    p({ children }) {
      return <p className="mb-4 last:mb-0 leading-relaxed text-slate-300">{children}</p>;
    },
    ul({ children }) {
      return <ul className="list-disc pl-6 mb-4 text-slate-300 space-y-1">{children}</ul>;
    },
    ol({ children }) {
      return <ol className="list-decimal pl-6 mb-4 text-slate-300 space-y-1">{children}</ol>;
    },
    li({ children }) {
      return <li className="leading-relaxed">{children}</li>;
    },
    h1({ children }) {
      return <h1 className="text-2xl font-bold text-slate-100 mt-6 mb-3 first:mt-0 border-b border-slate-800/60 pb-1">{children}</h1>;
    },
    h2({ children }) {
      return <h2 className="text-xl font-semibold text-slate-200 mt-5 mb-2 first:mt-0">{children}</h2>;
    },
    h3({ children }) {
      return <h3 className="text-lg font-medium text-slate-300 mt-4 mb-2 first:mt-0">{children}</h3>;
    },
    blockquote({ children }) {
      return <blockquote className="border-l-4 border-slate-700 pl-4 py-1 my-4 italic text-slate-400 bg-slate-900/30 rounded-r">{children}</blockquote>;
    },
  };

  return (
    <div className="flex flex-col flex-1 h-screen bg-slate-950 text-slate-100 font-sans">
      {/* Header */}
      <header className="flex items-center justify-between px-6 py-4 bg-slate-900 border-b border-slate-800 shadow-md z-10 select-none">
        <div className="flex items-center gap-3">
          <div className="w-3 h-3 rounded-full bg-emerald-500 animate-pulse" title="Ollama Active Connected" />
          <div>
            <h1 className="font-semibold text-lg tracking-tight text-white">Qwen Coder Chat</h1>
            <p className="text-xs text-slate-400">Local LLM Interface • qwen2.5-coder:latest</p>
          </div>
        </div>
        <div className="flex items-center gap-4">
          <button
            onClick={clearChat}
            disabled={messages.length === 0}
            className="px-3.5 py-1.5 text-xs font-medium text-slate-300 hover:text-white bg-slate-800 hover:bg-slate-750 disabled:opacity-40 disabled:hover:bg-slate-800 disabled:hover:text-slate-300 border border-slate-700/85 rounded-lg shadow-sm transition-all cursor-pointer select-none"
          >
            Clear History
          </button>
        </div>
      </header>

      {/* Main Layout */}
      <main className="flex-1 flex flex-col overflow-hidden relative">
        {/* Messages List Area */}
        <div className="flex-1 overflow-y-auto px-4 py-6 md:px-8 space-y-6 scrollbar-thin">
          {messages.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center max-w-lg mx-auto select-none space-y-4">
              <div className="w-16 h-16 rounded-2xl bg-slate-900 border border-slate-800 flex items-center justify-center text-3xl shadow-xl">
                🤖
              </div>
              <h2 className="text-xl font-bold text-white">Qwen 2.5 Coder Assistant</h2>
              <p className="text-sm text-slate-400 leading-relaxed">
                Start a local, private conversation with the <code className="text-xs bg-slate-900 border border-slate-800 px-1 py-0.5 rounded text-emerald-400 font-mono">qwen2.5-coder:latest</code> model. Ask coding questions, request refactors, or write scripts.
              </p>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 w-full pt-4">
                <button
                  onClick={() => setInput('Write a responsive layout using Tailwind CSS.')}
                  className="p-3 text-xs text-left text-slate-400 hover:text-slate-200 bg-slate-900 hover:bg-slate-850 border border-slate-800 rounded-xl transition-all cursor-pointer"
                >
                  💡 Responsive Tailwind Layout
                </button>
                <button
                  onClick={() => setInput('Implement a custom debounce function in Javascript.')}
                  className="p-3 text-xs text-left text-slate-400 hover:text-slate-200 bg-slate-900 hover:bg-slate-850 border border-slate-800 rounded-xl transition-all cursor-pointer"
                >
                  💡 JS Debounce Function
                </button>
              </div>
            </div>
          ) : (
            <div className="max-w-4xl mx-auto space-y-6">
              {messages.map((message, idx) => (
                <div
                  key={idx}
                  className={`flex flex-col ${
                    message.role === 'user' ? 'items-end' : 'items-start'
                  }`}
                >
                  <div className="flex items-center gap-2 mb-1 px-1 text-xs text-slate-500 font-mono select-none">
                    <span>{message.role === 'user' ? 'You' : 'Assistant'}</span>
                  </div>
                  <div
                    className={`max-w-full md:max-w-3xl rounded-2xl px-4 py-3 shadow-md ${
                      message.role === 'user'
                        ? 'bg-blue-600 text-white rounded-tr-none font-medium'
                        : 'bg-slate-900 border border-slate-800/80 text-slate-100 rounded-tl-none prose prose-invert prose-slate'
                    }`}
                  >
                    {message.role === 'user' ? (
                      <p className="whitespace-pre-wrap leading-relaxed text-sm">{message.content}</p>
                    ) : (
                      <ReactMarkdown components={markdownComponents}>
                        {message.content}
                      </ReactMarkdown>
                    )}
                  </div>
                </div>
              ))}

              {/* Server/Network Error Banner */}
              {error && (
                <div className="p-4 bg-red-950/40 border border-red-900/60 rounded-xl text-sm text-red-200 leading-relaxed max-w-3xl mx-auto shadow-md">
                  <div className="flex gap-2 font-bold mb-1 items-center text-red-400 select-none">
                    ⚠️ Connection Error
                  </div>
                  {error}
                </div>
              )}

              {/* Streaming loading indicator (when assistant hasn't sent any text yet) */}
              {isLoading && messages[messages.length - 1]?.content === '' && (
                <div className="flex flex-col items-start">
                  <div className="flex items-center gap-2 mb-1 px-1 text-xs text-slate-500 font-mono select-none">
                    <span>Assistant</span>
                  </div>
                  <div className="bg-slate-900 border border-slate-800/80 rounded-2xl rounded-tl-none px-4 py-3 flex items-center justify-center gap-1.5 min-w-[70px] h-[40px] shadow-md">
                    <span className="w-2 h-2 rounded-full bg-slate-500 animate-bounce" style={{ animationDelay: '0ms' }} />
                    <span className="w-2 h-2 rounded-full bg-slate-500 animate-bounce" style={{ animationDelay: '150ms' }} />
                    <span className="w-2 h-2 rounded-full bg-slate-500 animate-bounce" style={{ animationDelay: '300ms' }} />
                  </div>
                </div>
              )}
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* Input Text Form Area */}
        <div className="bg-gradient-to-t from-slate-950 via-slate-950/95 to-transparent px-4 py-4 md:px-8 border-t border-slate-900/40">
          <form onSubmit={handleSubmit} className="max-w-4xl mx-auto flex items-end gap-3 bg-slate-900 border border-slate-800 rounded-2xl p-2 focus-within:border-blue-500/80 focus-within:ring-1 focus-within:ring-blue-500/80 shadow-2xl transition-all">
            <textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask Qwen Coder..."
              rows={Math.min(6, input.split('\n').length || 1)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  handleSubmit(e);
                }
              }}
              disabled={isLoading}
              className="flex-1 max-h-40 bg-transparent text-sm text-slate-100 placeholder-slate-500 border-none outline-none ring-0 focus:ring-0 focus:outline-none p-2 resize-none leading-relaxed"
            />
            <button
              type="submit"
              disabled={isLoading || !input.trim()}
              className="h-10 px-4 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-40 disabled:hover:bg-blue-600 text-white font-medium text-sm flex items-center justify-center gap-1.5 transition-all shadow-md cursor-pointer select-none"
            >
              Send
            </button>
          </form>
          <div className="max-w-4xl mx-auto text-center mt-2 text-[10px] text-slate-500 select-none">
            Ctrl+Enter or Enter to send • Shift+Enter for new line
          </div>
        </div>
      </main>
    </div>
  );
}
