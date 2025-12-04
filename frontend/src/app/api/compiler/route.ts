import { NextResponse } from 'next/server';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function executeCode(code: string, language: string, input: string): Promise<{ result: string | null; error: string | null }> {
  try {
    // Validate input
    if (typeof input !== 'string') {
      return { result: null, error: `Invalid input: expected string, got ${typeof input}` };
    }

    // Parse input: "2, 3" -> num1: 2, num2: 3
    const inputMatch = input.match(/^\s*(-?\d+)\s*,\s*(-?\d+)\s*$/);
    if (!inputMatch) {
      return { result: null, error: `Invalid input format: expected "number, number" (got "${input}")` };
    }
    const num1 = parseInt(inputMatch[1]);
    const num2 = parseInt(inputMatch[2]);
    if (isNaN(num1) || isNaN(num2)) {
      return { result: null, error: `Invalid input: numbers must be valid integers (got "${input}")` };
    }

    // Map frontend language to backend
    const languageMap: { [key: string]: string } = {
      javascript: 'JAVASCRIPT',
      python: 'PYTHON',
      cpp: 'CPLUSPLUS',
      java: 'JAVA',
    };
    const backendLanguage = languageMap[language.toLowerCase()];
    if (!backendLanguage) {
      return { result: null, error: 'Unsupported language' };
    }

    if (language === 'javascript') {
      let loggedOutput = '';
      const mockConsoleLog = (...args: any[]) => {
        loggedOutput += args.join(' ') + '\n';
      };
      try {
        new Function('num1', 'num2', 'console', code);
      } catch (syntaxError) {
        return { result: null, error: `SyntaxError: ${syntaxError.message}` };
      }
      const func = new Function('num1', 'num2', 'console', `
        ${code}
        return solution(num1, num2);
      `);
      const result = func(num1, num2, { log: mockConsoleLog });
      const resultStr = loggedOutput || (result !== undefined ? result.toString() : '0');
      return { result: resultStr, error: null };
    } else if (language === 'python') {
      if (!code.includes('def solution(num1, num2):')) {
        return { result: null, error: 'SyntaxError: invalid function definition' };
      }
      const returnMatch = code.match(/return\s+(.+)/);
      let resultStr = '0';
      if (returnMatch) {
        resultStr = returnMatch[1].trim();
      }
      return { result: resultStr, error: null };
    } else if (language === 'cpp') {
      if (!code.includes('int solution(int num1, int num2)')) {
        return { result: null, error: 'SyntaxError: invalid function definition' };
      }
      const returnMatch = code.match(/return\s+(.+);/);
      let resultStr = '0';
      if (returnMatch) {
        resultStr = returnMatch[1].trim();
      }
      return { result: resultStr, error: null };
    } else if (language === 'java') {
      if (!code.includes('public int solution(int num1, int num2)')) {
        return { result: null, error: 'SyntaxError: invalid method definition' };
      }
      const returnMatch = code.match(/return\s+(.+);/);
      let resultStr = '0';
      if (returnMatch) {
        resultStr = returnMatch[1].trim();
      }
      return { result: resultStr, error: null };
    }
    return { result: null, error: 'Unsupported language' };
  } catch (error) {
    return { result: null, error: `RuntimeError: ${error.message}` };
  }
}

export async function POST(request: Request) {
  try {
    const { code, language, testCases, battleId, userId } = await request.json();

    if (!code || !language || !testCases || !Array.isArray(testCases)) {
      return NextResponse.json({ error: 'Missing or invalid code, language, or test cases' }, { status: 400 });
    }

    const executionResults = await Promise.all(
      testCases.map(async (testCase: { input: string; output: string }) => {
        if (!testCase.input || !testCase.output) {
          return { error: 'Invalid test case: missing input or output' };
        }
        const { result, error } = await executeCode(code, language, testCase.input);
        if (error) {
          return { error };
        }
        const actual = result || '0';
        const passed = actual === testCase.output;
        return {
          passed,
          input: testCase.input,
          expected: testCase.output,
          actual,
        };
      })
    );

    const errorResult = executionResults.find((r) => r.error);
    if (errorResult) {
      return NextResponse.json({ error: errorResult.error });
    }

    // Save submission
    if (battleId && userId) {
      await prisma.submission.create({
        data: {
          userId,
          battleId,
          code,
          language: languageMap[language.toLowerCase()] || 'JAVASCRIPT',
          isCorrect: executionResults.every((r) => r.passed),
          status: executionResults.every((r) => r.passed) ? 'ACCEPTED' : 'REJECTED',
          testCaseResults: {
            create: executionResults.map((r) => ({
              input: r.input,
              expected: r.expected,
              output: r.actual,
              status: r.passed ? 'PASSED' : 'FAILED',
            })),
          },
        },
      });
    }

    return NextResponse.json({ results: executionResults });
  } catch (error) {
    return NextResponse.json({ error: `ServerError: ${error.message}` }, { status: 500 });
  }
}