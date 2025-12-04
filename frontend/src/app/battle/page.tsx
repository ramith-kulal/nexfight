'use client';

import { useEffect, useState } from 'react';
import io, { Socket } from 'socket.io-client';
import Link from 'next/link';
import axios from 'axios';
import Editor from '@monaco-editor/react';
import { FaPlay, FaCheck, FaSignOutAlt, FaCopy, FaAngleDown, FaAngleUp, FaExclamationCircle } from 'react-icons/fa';

// Initialize Socket.IO client
const socket: Socket = io('http://localhost:4000', {
  autoConnect: false,
});

interface Question {
  id: string;
  title: string;
  description: string;
  testCases: { input: string; output: string }[];
  difficulty: 'EASY' | 'MEDIUM' | 'HARD';
}

interface TestResult {
  passed: boolean;
  input: string;
  expected: string;
  actual: string;
}

interface Message {
  message: string;
  senderId: string;
}

export default function BattlePage() {
  const [isMatched, setIsMatched] = useState(false);
  const [roomId, setRoomId] = useState<string | null>(null);
  const [opponentId, setOpponentId] = useState<string | null>(null);
  const [question, setQuestion] = useState<Question | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [messageInput, setMessageInput] = useState('');
  const [isWaiting, setIsWaiting] = useState(false);
  const [language, setLanguage] = useState('javascript');
  const [code, setCode] = useState(getDefaultCode('javascript'));
  const [testResults, setTestResults] = useState<TestResult[]>([]);
  const [compilerError, setCompilerError] = useState<string | null>(null);
  const [isCopied, setIsCopied] = useState(false);
  const [battleStatus, setBattleStatus] = useState<string | null>(null);
  const [expandedTests, setExpandedTests] = useState<boolean[]>([]);

  // Default code templates
  function getDefaultCode(lang: string) {
    switch (lang) {
      case 'javascript':
        return `function solution({ nums, target }) {\n  // Write your code here\n  return [0, 1];\n}`;
      case 'cpp':
        return `#include <vector>\nusing namespace std;\n\nvector<int> solution(vector<int> nums, int target) {\n  // Write your code here\n  return {0, 1};\n}`;
      case 'java':
        return `class Solution {\n  public int[] solution(int[] nums, int target) {\n    // Write your code here\n    return new int[]{0, 1};\n  }\n}`;
      case 'python':
        return `def solution(nums, target):\n    # Write your code here\n    return [0, 1]\n`;
      default:
        return '// Select a language';
    }
  }

  useEffect(() => {
    socket.connect();

    socket.on('matched', ({ roomId, opponentId, question }: { roomId: string; opponentId: string; question: Question }) => {
      setIsMatched(true);
      setRoomId(roomId);
      setOpponentId(opponentId);
      setQuestion(question);
      setIsWaiting(false);
      setCode(getDefaultCode(language));
      setTestResults([]);
      setCompilerError(null);
      setBattleStatus(null);
      setExpandedTests([]);
    });

    socket.on('receive-message', ({ message, senderId }: Message) => {
      setMessages((prev) => [...prev, { message, senderId }]);
    });

    socket.on('battle-won', ({ winnerId }: { winnerId: string }) => {
      const status = winnerId === socket.id ? 'You won the battle!' : 'Opponent won the battle!';
      setBattleStatus(status);
      alert(status);
    });

    socket.on('opponent-disconnected', () => {
      alert('Opponent disconnected');
      resetBattleState();
    });

    socket.on('error', ({ message }: { message: string }) => {
      alert(message);
      resetBattleState();
    });

    socket.on('connect_error', (error) => {
      console.error('Socket.IO connection error:', error);
      alert('Failed to connect to server. Please try again.');
    });

    return () => {
      socket.off('matched');
      socket.off('receive-message');
      socket.off('battle-won');
      socket.off('opponent-disconnected');
      socket.off('error');
      socket.off('connect_error');
      socket.disconnect();
    };
  }, []);

  const resetBattleState = () => {
    setIsMatched(false);
    setRoomId(null);
    setOpponentId(null);
    setMessages([]);
    setQuestion(null);
    setCode(getDefaultCode(language));
    setTestResults([]);
    setCompilerError(null);
    setIsWaiting(false);
    setIsCopied(false);
    setBattleStatus(null);
    setExpandedTests([]);
  };

  const fetchRandomQuestion = async () => {
    try {
      const response = await axios.get('/api/questions/random');
      setQuestion(response.data);
    } catch (error: any) {
      console.error('Error fetching question:', error);
      const message = error.response?.data?.error || 'Failed to fetch question';
      alert(message);
    }
  };

  const sendMessage = (emoji?: string) => {
    if ((messageInput.trim() || emoji) && roomId) {
      const message = emoji || messageInput;
      socket.emit('send-message', { roomId, message });
      setMessages((prev) => [...prev, { message, senderId: socket.id }]);
      setMessageInput('');
    }
  };

  const leaveBattle = () => {
    if (roomId) {
      socket.emit('leave-battle', { roomId });
      resetBattleState();
    }
  };

  const joinBattle = () => {
    setIsWaiting(true);
    socket.emit('join-battle');
  };

  const handleLanguageChange = (newLanguage: string) => {
    setLanguage(newLanguage);
    setCode(getDefaultCode(newLanguage));
    setTestResults([]);
    setCompilerError(null);
    setExpandedTests([]);
  };

  const runCode = async (isSubmit: boolean = false) => {
    if (!question || !question.testCases || !roomId) {
      alert('No question, test cases, or room available');
      return;
    }

    try {
      const response = await axios.post('/api/compiler', {
        code,
        language,
        testCases: question.testCases,
      });

      const { results, error } = response.data;
      if (error) {
        setCompilerError(error);
        setTestResults([]);
        setExpandedTests([]);
      } else {
        setCompilerError(null);
        setTestResults(results);
        setExpandedTests(new Array(results.length).fill(false));

        if (isSubmit && results.every((r: TestResult) => r.passed)) {
          socket.emit('submit-solution', { roomId });
        } else if (isSubmit) {
          alert('Submission failed: Not all test cases passed');
        }
      }
    } catch (error) {
      setCompilerError(`Failed to execute code: ${error.message}`);
      setTestResults([]);
      setExpandedTests([]);
    }
  };

  const copyCode = () => {
    navigator.clipboard.writeText(code).then(() => {
      setIsCopied(true);
      setTimeout(() => setIsCopied(false), 2000);
    });
  };

  const formatTestCase = (value: string): string => {
    try {
      const parsed = JSON.parse(value);
      return JSON.stringify(parsed, null, 2);
    } catch {
      return value;
    }
  };

  const toggleTestCase = (index: number) => {
    setExpandedTests((prev) => {
      const newExpanded = [...prev];
      newExpanded[index] = !newExpanded[index];
      return newExpanded;
    });
  };

  return (
    <div className="h-screen bg-[#1e1e1e] text-[#d4d4d4] font-sans flex flex-col overflow-hidden">
      {/* Top Bar */}
      <div className="bg-gradient-to-r from-[#1e1e1e] to-[#252526] p-3 flex justify-between items-center border-b border-[#3c3c3c] shadow-md">
        <h1 className="text-lg font-semibold">Coding Battle</h1>
        <div className="flex gap-2 items-center">
          {isMatched && (
            <>
              <button
                onClick={() => runCode(false)}
                className="flex items-center gap-1 px-3 py-1 bg-[#1c1c1c] rounded-md hover:bg-[#3c3c3c] transition-all shadow-sm hover:scale-105"
                title="Run Code"
              >
                <FaPlay className="text-[#2ea043]" />
                <span className="text-sm text-[#d4d4d4]">Run Code</span>
              </button>
              <button
                onClick={() => runCode(true)}
                className="flex items-center gap-1 px-3 py-1 bg-[#1c1c1c] rounded-md hover:bg-[#3c3c3c] transition-all shadow-sm hover:scale-105"
                title="Submit"
              >
                <FaCheck className="text-[#0078d4]" />
                <span className="text-sm text-[#d4d4d4]">Submit</span>
              </button>
              <button
                onClick={copyCode}
                className="flex items-center gap-1 px-3 py-1 bg-[#1c1c1c] rounded-md hover:bg-[#3c3c3c] transition-all shadow-sm hover:scale-105"
                title={isCopied ? 'Copied!' : 'Copy Code'}
              >
                <FaCopy className={isCopied ? 'text-[#d4d4d4]' : 'text-[#858585]'} />
                <span className="text-sm text-[#d4d4d4]">{isCopied ? 'Copied!' : 'Copy Code'}</span>
              </button>
              <button
                onClick={leaveBattle}
                className="flex items-center gap-1 px-3 py-1 bg-[#1c1c1c] rounded-md hover:bg-[#3c3c3c] transition-all shadow-sm hover:scale-105"
                title="Leave Battle"
              >
                <FaSignOutAlt className="text-[#d33]" />
                <span className="text-sm text-[#d4d4d4]">Leave Battle</span>
              </button>
            </>
          )}
          <Link href="/">
            <button className="px-3 py-1 bg-[#252526] rounded-md hover:bg-[#3c3c3c] transition-all text-sm shadow-sm">
              Home
            </button>
          </Link>
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 flex flex-col md:flex-row overflow-hidden">
        {/* Left Panel: Question and Chat */}
        <div className="w-full md:w-2/5 flex flex-col border-r border-[#3c3c3c] h-full">
          {isMatched ? (
            <div className="flex flex-col h-full">
              {/* Problem Section */}
              <div className="flex-[2] p-4 overflow-y-auto custom-scrollbar bg-[#252526] rounded-t-lg shadow-md">
                <div className="bg-[#252526] rounded-lg p-4">
                  <p className="text-xs text-[#858585] mb-2">Opponent ID: {opponentId}</p>
                  <h2 className="text-base font-semibold mb-2">Problem</h2>
                  {question ? (
                    <div>
                      <h3 className="text-lg font-bold">{question.title}</h3>
                      <p className="mt-1 text-xs text-[#2ea043]">
                        {question.difficulty.charAt(0) + question.difficulty.slice(1).toLowerCase()}
                      </p>
                      <p className="mt-2 text-sm text-[#858585]">{question.description}</p>
                      {question.testCases && (
                        <div className="mt-3">
                          <h4 className="font-semibold text-xs">Example Test Cases</h4>
                          <pre className="bg-[#1c1c1c] p-2 mt-1 rounded-lg text-xs font-mono text-[#858585]">
                            {JSON.stringify(question.testCases, null, 2)}
                          </pre>
                        </div>
                      )}
                    </div>
                  ) : (
                    <p className="text-[#858585] text-sm">No question available</p>
                  )}
                </div>
              </div>

              {/* Chat Section */}
              <div className="flex-1 p-3 bg-[#252526] rounded-b-lg shadow-md">
                <h2 className="text-sm font-semibold mb-2">Chat</h2>
                <div className="h-40 overflow-y-auto mb-2 p-2 bg-[#1c1c1c] rounded-lg custom-scrollbar">
                  {messages.map((msg, i) => (
                    <div
                      key={i}
                      className={`flex items-center gap-2 mb-2 ${
                        msg.senderId === socket.id ? 'justify-end' : 'justify-start'
                      }`}
                    >
                      <div
                        className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold ${
                          msg.senderId === socket.id ? 'bg-[#0078d4]' : 'bg-[#2ea043]'
                        }`}
                      >
                        {msg.senderId === socket.id ? 'Y' : 'O'}
                      </div>
                      <p
                        className={`p-2 rounded-lg max-w-[80%] ${
                          msg.senderId === socket.id
                            ? 'bg-[#0078d4] text-white'
                            : 'bg-[#252526] text-[#d4d4d4]'
                        } ${/^[👍😄🚀]$/.test(msg.message) ? 'text-lg px-2 py-1' : 'text-sm'}`}
                      >
                        {msg.message}
                      </p>
                    </div>
                  ))}
                </div>
                <div className="flex flex-col gap-2">
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={messageInput}
                      onChange={(e) => setMessageInput(e.target.value)}
                      onKeyDown={(e) => e.key === 'Enter' && sendMessage()}
                      className="flex-1 p-2 bg-[#1c1c1c] border border-[#3c3c3c] rounded-lg text-[#d4d4d4] text-sm placeholder-[#858585]"
                      placeholder="Type a message..."
                    />
                    <button
                      onClick={() => sendMessage()}
                      className="px-3 py-2 bg-[#0078d4] text-white rounded-lg hover:bg-[#3c3c3c] transition-all text-sm"
                    >
                      Send
                    </button>
                  </div>
                  <div className="flex gap-2 justify-center">
                    {['👍', '😄', '🚀'].map((emoji) => (
                      <button
                        key={emoji}
                        onClick={() => sendMessage(emoji)}
                        className="w-8 h-8 bg-[#252526] rounded-full flex items-center justify-center text-lg hover:bg-[#3c3c3c] transition-all hover:scale-110 shadow-sm"
                      >
                        {emoji}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="flex-1 p-4 text-center bg-[#252526] rounded-lg shadow-md">
              <p className="text-base text-[#858585]">
                {isWaiting ? (
                  <span className="flex items-center justify-center gap-2">
                    Waiting for opponent
                    <span className="animate-pulse">...</span>
                  </span>
                ) : (
                  'Ready to battle?'
                )}
              </p>
              <div className="mt-4 flex gap-3 justify-center">
                {!isWaiting && (
                  <button
                    onClick={joinBattle}
                    className="px-4 py-2 bg-[#0078d4] text-white rounded-lg hover:bg-[#3c3c3c] transition-all text-sm shadow-sm"
                  >
                    Start Battle
                  </button>
                )}
                {!isWaiting && (
                  <button
                    onClick={fetchRandomQuestion}
                    className="px-4 py-2 bg-[#2ea043] text-white rounded-lg hover:bg-[#3c3c3c] transition-all text-sm shadow-sm"
                  >
                    Preview Question
                  </button>
                )}
                <Link href="/">
                  <button className="px-4 py-2 bg-[#252526] text-[#d4d4d4] rounded-lg hover:bg-[#3c3c3c] transition-all text-sm shadow-sm">
                    Cancel
                  </button>
                </Link>
              </div>
            </div>
          )}
        </div>

        {/* Right Panel: Code Editor and Test Results */}
        {isMatched && (
          <div className="w-full md:w-3/5 flex flex-col p-4 flex-1 overflow-hidden">
            {/* Battle Status */}
            {battleStatus && (
              <div className="mb-2 p-2 bg-[#252526] rounded-lg text-center text-sm font-semibold text-[#d4d4d4]">
                {battleStatus}
              </div>
            )}

            {/* Editor Toolbar */}
            <div className="flex justify-between items-center mb-2 bg-[#252526] p-2 rounded-t-lg shadow-md">
              <h2 className="text-sm font-semibold">Code Editor</h2>
              <div className="flex gap-2 items-center">
                <select
                  value={language}
                  onChange={(e) => handleLanguageChange(e.target.value)}
                  className="p-1 bg-[#1c1c1c] border border-[#3c3c3c] rounded-lg text-[#d4d4d4] text-sm"
                >
                  <option value="javascript">JavaScript</option>
                  <option value="cpp">C++</option>
                  <option value="java">Java</option>
                  <option value="python">Python</option>
                </select>
              </div>
            </div>

            {/* Monaco Editor */}
            <div className="border border-[#3c3c3c] rounded-b-lg shadow-md flex-1 overflow-hidden">
              <Editor
                height="100%"
                language={language}
                theme="vs-dark"
                value={code}
                onChange={(value) => setCode(value || '')}
                options={{
                  minimap: { enabled: false },
                  fontSize: 14,
                  scrollBeyondLastLine: false,
                  automaticLayout: true,
                  lineNumbers: 'on',
                  roundedSelection: true,
                  padding: { top: 10, bottom: 10 },
                  fontFamily: 'monospace',
                }}
              />
            </div>

            {/* Test Results */}
            {(testResults.length > 0 || compilerError) && (
              <div className="mt-3 bg-[#252526] p-3 rounded-lg shadow-md animate-fade-in">
                <h4 className="font-semibold text-sm mb-2 text-[#d4d4d4]">Test Results</h4>
                <div className="min-h-[48px] max-h-48 overflow-y-auto custom-scrollbar">
                  {compilerError ? (
                    <div className="bg-[#1c1c1c] rounded-lg p-4 border-2 border-[#d33] flex items-start gap-3">
                      <FaExclamationCircle className="text-[#d33] text-lg mt-1" />
                      <div className="flex-1">
                        <p className="font-bold text-sm text-[#d4d4d4]">Compiler Error</p>
                        <pre className="text-sm text-[#d4d4d4] font-mono whitespace-pre-wrap">{compilerError}</pre>
                      </div>
                    </div>
                  ) : (
                    testResults.map((result, index) => (
                      <div
                        key={index}
                        className={`bg-[#1c1c1c] rounded-lg p-3 mb-2 transition-all ${
                          result.passed ? 'border-l-4 border-[#2ea043]' : 'border-l-4 border-[#d33]'
                        }`}
                      >
                        <button
                          className="flex justify-between items-center w-full text-left"
                          onClick={() => toggleTestCase(index)}
                        >
                          <div className="flex items-center gap-2">
                            <span className="text-base">{result.passed ? '✅' : '❌'}</span>
                            <span className="font-semibold text-sm">
                              Test Case {index + 1}: {result.passed ? 'Passed' : 'Failed'}
                            </span>
                          </div>
                          {expandedTests[index] ? (
                            <FaAngleUp className="text-[#858585]" />
                          ) : (
                            <FaAngleDown className="text-[#858585]" />
                          )}
                        </button>
                        {expandedTests[index] && (
                          <div className="mt-2 text-xs text-[#858585] font-mono">
                            <p>
                              <span className="font-semibold text-[#d4d4d4]">Input:</span>
                              <pre className="inline-block ml-2">{formatTestCase(result.input)}</pre>
                            </p>
                            <p>
                              <span className="font-semibold text-[#d4d4d4]">Expected:</span>
                              <pre className="inline-block ml-2">{formatTestCase(result.expected)}</pre>
                            </p>
                            <p>
                              <span className="font-semibold text-[#d4d4d4]">Actual:</span>
                              <pre className="inline-block ml-2">{formatTestCase(result.actual)}</pre>
                            </p>
                          </div>
                        )}
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Custom Scrollbar and Animations */}
      <style jsx>{`
        .custom-scrollbar::-webkit-scrollbar {
          width: 8px;
        }
        .custom-scrollbar::-webkit-scrollbar-track {
          background: #1e1e1e;
          box-shadow: inset 0 0 5px #000000;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb {
          background: rgba(100, 100, 100, 0.4);
          border-radius: 4px;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb:hover {
          background: rgba(80, 80, 80, 0.7);
        }
        .custom-scrollbar::-webkit-scrollbar-thumb:active {
          background: rgba(150, 150, 150, 0.4);
        }
        @keyframes fade-in {
          from {
            opacity: 0;
            transform: translateY(10px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }
        .animate-fade-in {
          animation: fade-in 0.3s ease-out;
        }
      `}</style>
    </div>
  );
}