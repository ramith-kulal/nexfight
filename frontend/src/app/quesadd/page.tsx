'use client';

import { useState } from 'react';

export default function AddQuestionForm() {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [difficulty, setDifficulty] = useState('EASY');
  const [testCases, setTestCases] = useState([{ input: '', output: '' }]);
  const [starterCodes, setStarterCodes] = useState({
    JAVASCRIPT: 'function solution(num1, num2) {\n  return 0;\n}',
    PYTHON: 'def solution(num1, num2):\n    return 0',
    CPLUSPLUS: 'int solution(int num1, int num2) {\n  return 0;\n}',
    JAVA: 'class Solution {\n  public int solution(int num1, int num2) {\n    return 0;\n  }\n}',
  });
  const [activeLang, setActiveLang] = useState('JAVASCRIPT');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');

  const handleAddTestCase = () => {
    setTestCases([...testCases, { input: '', output: '' }]);
  };

  const handleRemoveTestCase = (index: number) => {
    if (testCases.length > 1) {
      setTestCases(testCases.filter((_, i) => i !== index));
    }
  };

  const handleTestCaseChange = (index: number, field: 'input' | 'output', value: string) => {
    const newTestCases = [...testCases];
    newTestCases[index][field] = value;
    setTestCases(newTestCases);
  };

  const handleStarterCodeChange = (language: 'JAVASCRIPT' | 'PYTHON' | 'CPLUSPLUS' | 'JAVA', value: string) => {
    setStarterCodes((prev) => ({ ...prev, [language]: value }));
  };

  const validateForm = () => {
    if (!title.trim()) return 'Title is required';
    if (!description.trim()) return 'Description is required';
    for (const tc of testCases) {
      if (!tc.input.trim() || !tc.output.trim()) {
        return 'All test cases must have input and output';
      }
      if (!tc.input.match(/^\s*-?\d+\s*,\s*-?\d+\s*$/)) {
        return 'Test case input must be in format: number, number (e.g., 2, 3)';
      }
      if (!tc.output.match(/^\s*-?\d+\s*$/)) {
        return 'Test case output must be a number (e.g., 5)';
      }
    }
    return null;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setMessage('');

    const validationError = validateForm();
    if (validationError) {
      setMessage(validationError);
      setLoading(false);
      return;
    }

    try {
      const starterCodesArray = Object.entries(starterCodes)
        .filter(([_, code]) => code.trim())
        .map(([language, code]) => ({ language, code }));

      const res = await fetch('/api/questions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          title,
          description,
          difficulty,
          testCases,
          starterCodes: starterCodesArray,
        }),
      });

      const data = await res.json();
      if (res.ok) {
        setMessage('Question added successfully!');
        setTitle('');
        setDescription('');
        setDifficulty('EASY');
        setTestCases([{ input: '', output: '' }]);
        setStarterCodes({
          JAVASCRIPT: 'function solution(num1, num2) {\n  return 0;\n}',
          PYTHON: 'def solution(num1, num2):\n    return 0',
          CPLUSPLUS: 'int solution(int num1, int num2) {\n  return 0;\n}',
          JAVA: 'class Solution {\n  public int solution(int num1, int num2) {\n    return 0;\n  }\n}',
        });
      } else {
        setMessage(data.error || 'Something went wrong');
      }
    } catch (error) {
      console.error(error);
      setMessage('Something went wrong');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto p-6 bg-[#1e1e1e] text-[#d4d4d4] font-sans">
      <h2 className="text-2xl font-bold mb-4">Add a New Question</h2>
      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Title */}
        <div>
          <label className="block mb-1 font-medium">Title</label>
          <input
            className="w-full border border-[#3c3c3c] rounded p-2 bg-[#252526] text-[#d4d4d4] focus:outline-none focus:border-[#0078d4]"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
            placeholder="e.g., Add Two Numbers"
          />
        </div>

        {/* Description */}
        <div>
          <label className="block mb-1 font-medium">Description</label>
          <textarea
            className="w-full border border-[#3c3c3c] rounded p-2 bg-[#252526] text-[#d4d4d4] focus:outline-none focus:border-[#0078d4]"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            required
            rows={5}
            placeholder="e.g., Given two integers num1 and num2, return their sum."
          />
        </div>

        {/* Difficulty */}
        <div>
          <label className="block mb-1 font-medium">Difficulty</label>
          <select
            className="w-full border border-[#3c3c3c] rounded p-2 bg-[#252526] text-[#d4d4d4] focus:outline-none focus:border-[#0078d4]"
            value={difficulty}
            onChange={(e) => setDifficulty(e.target.value)}
          >
            <option value="EASY">Easy</option>
            <option value="MEDIUM">Medium</option>
            <option value="HARD">Hard</option>
          </select>
        </div>

        {/* Test Cases */}
        <div>
          <label className="block mb-2 font-medium">Test Cases</label>
          {testCases.map((testCase, index) => (
            <div key={index} className="space-y-2 mb-4 border border-[#3c3c3c] rounded p-4 bg-[#252526]">
              <div>
                <label className="block mb-1 text-sm">Input</label>
                <input
                  className="w-full border border-[#3c3c3c] rounded p-2 bg-[#1c1c1c] text-[#d4d4d4] focus:outline-none focus:border-[#0078d4]"
                  placeholder="e.g., 2, 3"
                  value={testCase.input}
                  onChange={(e) => handleTestCaseChange(index, 'input', e.target.value)}
                  required
                />
              </div>
              <div>
                <label className="block mb-1 text-sm">Output</label>
                <input
                  className="w-full border border-[#3c3c3c] rounded p-2 bg-[#1c1c1c] text-[#d4d4d4] focus:outline-none focus:border-[#0078d4]"
                  placeholder="e.g., 5"
                  value={testCase.output}
                  onChange={(e) => handleTestCaseChange(index, 'output', e.target.value)}
                  required
                />
              </div>
              {testCases.length > 1 && (
                <button
                  type="button"
                  onClick={() => handleRemoveTestCase(index)}
                  className="text-sm text-[#d33] hover:text-[#ff5555]"
                >
                  Remove Test Case
                </button>
              )}
            </div>
          ))}
          <button
            type="button"
            onClick={handleAddTestCase}
            className="mt-2 px-4 py-2 bg-[#0078d4] text-white rounded hover:bg-[#005a9e]"
          >
            + Add Test Case
          </button>
        </div>

        {/* Starter Code */}
        <div>
          <label className="block mb-2 font-medium">Starter Code</label>
          <div className="flex border-b border-[#3c3c3c] mb-2">
            {['JAVASCRIPT', 'PYTHON', 'CPLUSPLUS', 'JAVA'].map((lang) => (
              <button
                key={lang}
                type="button"
                onClick={() => setActiveLang(lang)}
                className={`px-4 py-2 text-sm ${
                  activeLang === lang
                    ? 'border-b-2 border-[#0078d4] text-[#d4d4d4]'
                    : 'text-[#858585] hover:text-[#d4d4d4]'
                }`}
              >
                {lang.charAt(0) + lang.slice(1).toLowerCase()}
              </button>
            ))}
          </div>
          <textarea
            className="w-full border border-[#3c3c3c] rounded p-2 bg-[#1c1c1c] text-[#d4d4d4] font-mono text-sm focus:outline-none focus:border-[#0078d4]"
            value={starterCodes[activeLang as keyof typeof starterCodes]}
            onChange={(e) => handleStarterCodeChange(activeLang as keyof typeof starterCodes, e.target.value)}
            rows={8}
            required
          />
        </div>

        {/* Submit Button */}
        <button
          type="submit"
          disabled={loading}
          className={`w-full px-4 py-2 rounded text-white ${
            loading ? 'bg-[#3c3c3c] cursor-not-allowed' : 'bg-[#2ea043] hover:bg-[#1f7a2e]'
          }`}
        >
          {loading ? 'Adding...' : 'Add Question'}
        </button>

        {/* Message */}
        {message && (
          <p className={`mt-4 text-center ${message.includes('successfully') ? 'text-[#2ea043]' : 'text-[#d33]'}`}>
            {message}
          </p>
        )}
      </form>
    </div>
  );
}