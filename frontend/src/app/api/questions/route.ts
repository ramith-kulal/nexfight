import { NextResponse } from 'next/server';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

export async function POST(request: Request) {
  try {
    const { title, description, difficulty, testCases, starterCodes } = await request.json();

    if (!title || !description || !difficulty || !testCases || !Array.isArray(testCases) || !starterCodes || !Array.isArray(starterCodes)) {
      return NextResponse.json({ error: 'Missing or invalid required fields' }, { status: 400 });
    }

    if (!['EASY', 'MEDIUM', 'HARD'].includes(difficulty)) {
      return NextResponse.json({ error: 'Invalid difficulty' }, { status: 400 });
    }

    for (const tc of testCases) {
      if (!tc.input || !tc.output) {
        return NextResponse.json({ error: 'Test cases must have input and output' }, { status: 400 });
      }
      if (!tc.input.match(/^\s*-?\d+\s*,\s*-?\d+\s*$/)) {
        return NextResponse.json({ error: 'Test case input must be in format: number, number' }, { status: 400 });
      }
      if (!tc.output.match(/^\s*-?\d+\s*$/)) {
        return NextResponse.json({ error: 'Test case output must be a number' }, { status: 400 });
      }
    }

    const validLanguages = ['JAVASCRIPT', 'PYTHON', 'CPLUSPLUS', 'JAVA', 'C', 'RUBY', 'GO', 'PHP'];
    for (const sc of starterCodes) {
      if (!sc.language || !sc.code || !validLanguages.includes(sc.language)) {
        return NextResponse.json({ error: 'Invalid starter code language or code' }, { status: 400 });
      }
    }

    const question = await prisma.question.create({
      data: {
        title,
        description,
        difficulty,
        testCases: {
          create: testCases.map((tc: { input: string; output: string }) => ({
            input: tc.input,
            output: tc.output,
          })),
        },
        starterCodes: {
          create: starterCodes.map((sc: { language: string; code: string }) => ({
            language: sc.language,
            code: sc.code,
          })),
        },
      },
    });

    return NextResponse.json({ message: 'Question created successfully', question }, { status: 201 });
  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: 'Failed to create question' }, { status: 500 });
  }
}