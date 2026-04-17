import { useState, useEffect } from 'react';
import { Search, Plus, MoreVertical, Trash2, Calendar } from 'lucide-react';

interface ChatSession {
  id: string;
  title: string;
  messages: Array<{
    role: 'user' | 'assistant' | 'system';
    content: string;
    timestamp?: string;
  }>;
  createdAt: string;
  updatedAt: string;
}

interface ChatSidebarProps {
  isOpen: boolean;
  onClose: () => void;
  currentSessionId?: string;
  onSelectSession: (sessionId: string) => void;
  onNewChat: () => void;
  sessions?: ChatSession[];
  onDeleteSession?: (sessionId: string) => void;
}

export function ChatSidebar({
  isOpen,
  onClose,
  currentSessionId,
  onSelectSession,
  onNewChat,
  sessions = [],
  onDeleteSession
}: ChatSidebarProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [localSessions, setLocalSessions] = useState<ChatSession[]>(sessions);
  const [menuOpenId, setMenuOpenId] = useState<string | null>(null);

  useEffect(() => {
    setLocalSessions(sessions);
  }, [sessions]);

  const filteredSessions = searchQuery
    ? localSessions.filter(s =>
        s.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        s.messages.some(m => m.content.toLowerCase().includes(searchQuery.toLowerCase()))
      )
    : localSessions;

  const formatDate = (dateStr: string) => {
    const date = new Date(dateStr);
    const now = new Date();
    const diffDays = Math.floor((now.getTime() - date.getTime()) / (1000 * 60 * 60 * 24));

    if (diffDays === 0) return 'Today';
    if (diffDays === 1) return 'Yesterday';
    if (diffDays < 7) return `${diffDays} days ago`;
    return date.toLocaleDateString();
  };

  const handleDelete = (sessionId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (onDeleteSession) {
      onDeleteSession(sessionId);
    }
    setLocalSessions(prev => prev.filter(s => s.id !== sessionId));
    setMenuOpenId(null);
  };

  if (!isOpen) return null;

  return (
    <>
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/20 backdrop-blur-sm z-40 lg:hidden"
        onClick={onClose}
      />

      {/* Sidebar */}
      <div className="fixed left-0 top-0 h-full w-72 bg-white border-r border-slate-200 z-50 flex flex-col">
        {/* Header */}
        <div className="p-4 border-b border-slate-200">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold text-slate-900">Chat History</h2>
            <button
              onClick={onNewChat}
              className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
              title="New chat"
            >
              <Plus className="w-5 h-5" />
            </button>
          </div>

          {/* Search */}
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search conversations..."
              className="w-full pl-9 pr-4 py-2 bg-slate-100 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            />
          </div>
        </div>

        {/* Sessions List */}
        <div className="flex-1 overflow-y-auto">
          {filteredSessions.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-full text-slate-400 p-4">
              <p className="text-sm text-center">
                {searchQuery ? 'No matching conversations' : 'No chat history yet'}
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {filteredSessions.map((session) => (
                <div
                  key={session.id}
                  className={`relative group px-4 py-3 cursor-pointer hover:bg-slate-50 transition-colors ${
                    currentSessionId === session.id ? 'bg-blue-50 border-l-2 border-blue-600' : ''
                  }`}
                  onClick={() => onSelectSession(session.id)}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex-1 min-w-0">
                      <h3 className="font-medium text-slate-900 text-sm truncate">
                        {session.title || 'Untitled Chat'}
                      </h3>
                      <div className="flex items-center gap-1 mt-1">
                        <Calendar className="w-3 h-3 text-slate-400" />
                        <span className="text-xs text-slate-400">
                          {formatDate(session.updatedAt)}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 mt-1 truncate">
                        {session.messages[session.messages.length - 1]?.content || 'No messages'}
                      </p>
                    </div>

                    {/* Menu button */}
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        setMenuOpenId(menuOpenId === session.id ? null : session.id);
                      }}
                      className="p-1 text-slate-400 hover:text-slate-600 opacity-0 group-hover:opacity-100 transition-opacity"
                    >
                      <MoreVertical className="w-4 h-4" />
                    </button>
                  </div>

                  {/* Dropdown menu */}
                  {menuOpenId === session.id && (
                    <div className="absolute right-2 top-10 bg-white rounded-lg shadow-lg border border-slate-200 py-1 z-10">
                      <button
                        onClick={(e) => handleDelete(session.id, e)}
                        className="flex items-center gap-2 px-3 py-2 text-sm text-red-600 hover:bg-red-50 w-full"
                      >
                        <Trash2 className="w-4 h-4" />
                        Delete
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-slate-200">
          <button
            onClick={onNewChat}
            className="w-full flex items-center justify-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
          >
            <Plus className="w-4 h-4" />
            New Chat
          </button>
        </div>
      </div>
    </>
  );
}
