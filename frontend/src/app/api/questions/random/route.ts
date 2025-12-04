import { NextResponse } from 'next/server';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

export async function GET() {
  try {
    const questions = await prisma.question.findMany({
      include: {
        testCases: true,
        starterCodes: true,
      },
    });
    if (questions.length === 0) {
      return NextResponse.json({ error: 'No questions available' }, { status: 404 });
    }
    const randomIndex = Math.floor(Math.random() * questions.length);
    return NextResponse.json(questions[randomIndex]);
  } catch (error) {
    return NextResponse.json({ error: 'Failed to fetch question' }, { status: 500 });
  }
}