'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

type BookId = 'high-frequency' | 'basic' | 'advanced';
type Phase = 'answering' | 'correct' | 'incorrect' | 'finished';

type WordItem = {
  id: number;
  word: string;
  pronunciation: string;
  definition: string;
  audioUrl: string;
};

type BookProgress = {
  attempted: number;
  correct: number;
  mastered: number[];
};

const books: Array<{
  id: BookId;
  name: string;
  count: number;
  tone: string;
  tag: string;
  description: string;
}> = [
  {
    id: 'high-frequency',
    name: '高频答案词',
    count: 937,
    tone: 'coral',
    tag: '必修',
    description: '历年听力考试中经常出现的核心答案词',
  },
  {
    id: 'basic',
    name: '基础答案词',
    count: 593,
    tone: 'amber',
    tag: 'A1–B2',
    description: '适合基础阶段，先练稳简单答案词',
  },
  {
    id: 'advanced',
    name: '进阶答案词',
    count: 196,
    tone: 'violet',
    tag: 'C1–C2',
    description: '面向高分目标，集中攻克较难词汇',
  },
];

const emptyProgress: Record<BookId, BookProgress> = {
  'high-frequency': { attempted: 0, correct: 0, mastered: [] },
  basic: { attempted: 0, correct: 0, mastered: [] },
  advanced: { attempted: 0, correct: 0, mastered: [] },
};

function shuffle<T>(items: T[]) {
  const copy = [...items];
  for (let index = copy.length - 1; index > 0; index -= 1) {
    const target = Math.floor(Math.random() * (index + 1));
    [copy[index], copy[target]] = [copy[target], copy[index]];
  }
  return copy;
}

function normalizeAnswer(value: string) {
  return value.normalize('NFKC').trim().toLocaleLowerCase('en-GB');
}

export default function DictationApp() {
  const [activeBook, setActiveBook] = useState<BookId>('high-frequency');
  const [words, setWords] = useState<WordItem[]>([]);
  const [deck, setDeck] = useState<WordItem[]>([]);
  const [position, setPosition] = useState(0);
  const [sessionSize, setSessionSize] = useState(20);
  const [answer, setAnswer] = useState('');
  const [phase, setPhase] = useState<Phase>('answering');
  const [correctCount, setCorrectCount] = useState(0);
  const [reviewCount, setReviewCount] = useState(0);
  const [speed, setSpeed] = useState(1);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState('');
  const [progressByBook, setProgressByBook] = useState(emptyProgress);
  const audioRef = useRef<HTMLAudioElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const autoPlayNextRef = useRef(false);

  const book = books.find((item) => item.id === activeBook) ?? books[0];
  const current = deck[position];
  const roundProgress = deck.length ? Math.min(100, ((position + 1) / deck.length) * 100) : 0;

  useEffect(() => {
    const restored = { ...emptyProgress };
    for (const item of books) {
      try {
        const stored = localStorage.getItem(`ielts-dictation-progress:${item.id}`);
        if (stored) restored[item.id] = JSON.parse(stored) as BookProgress;
      } catch {
        // A malformed local record should never block practice.
      }
    }
    setProgressByBook(restored);
  }, []);

  const startRound = useCallback((source: WordItem[], size: number) => {
    const nextDeck = shuffle(source).slice(0, size === 0 ? source.length : size);
    autoPlayNextRef.current = false;
    setDeck(nextDeck);
    setPosition(0);
    setAnswer('');
    setPhase('answering');
    setCorrectCount(0);
    setReviewCount(0);
    setMessage('');
    window.setTimeout(() => inputRef.current?.focus(), 50);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setMessage('');
    fetch(`/data/${activeBook}.json`, { signal: controller.signal })
      .then((response) => {
        if (!response.ok) throw new Error('词库加载失败');
        return response.json() as Promise<WordItem[]>;
      })
      .then((items) => {
        setWords(items);
        startRound(items, sessionSize);
        setLoading(false);
      })
      .catch((error: Error) => {
        if (error.name !== 'AbortError') {
          setLoading(false);
          setMessage('词库暂时没有加载成功，请刷新页面重试。');
        }
      });
    return () => controller.abort();
  }, [activeBook, sessionSize, startRound]);

  useEffect(() => {
    if (audioRef.current) audioRef.current.playbackRate = speed;
  }, [speed, current]);

  const playAudio = useCallback(async () => {
    if (!current || !audioRef.current) return;
    setMessage('');
    try {
      audioRef.current.playbackRate = speed;
      audioRef.current.currentTime = 0;
      if (audioRef.current.readyState === 0) audioRef.current.load();
      await audioRef.current.play();
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return;
      setMessage('音频加载失败，请刷新页面后重试。');
    }
  }, [current, speed]);

  const recordAttempt = useCallback((isCorrect: boolean, wordId: number) => {
    setProgressByBook((previous) => {
      const currentProgress = previous[activeBook];
      const mastered = isCorrect
        ? Array.from(new Set([...currentProgress.mastered, wordId]))
        : currentProgress.mastered;
      const next = {
        attempted: currentProgress.attempted + 1,
        correct: currentProgress.correct + (isCorrect ? 1 : 0),
        mastered,
      };
      localStorage.setItem(`ielts-dictation-progress:${activeBook}`, JSON.stringify(next));
      return { ...previous, [activeBook]: next };
    });
  }, [activeBook]);

  const checkAnswer = useCallback((skip = false) => {
    if (!current || phase !== 'answering') return;
    if (!skip && !answer.trim()) {
      setMessage('先输入你的答案，再提交。');
      inputRef.current?.focus();
      return;
    }
    const isCorrect = !skip && normalizeAnswer(answer) === normalizeAnswer(current.word);
    if (!isCorrect) {
      setDeck((currentDeck) => [...currentDeck, current]);
    }
    setPhase(isCorrect ? 'correct' : 'incorrect');
    setCorrectCount((count) => count + (isCorrect ? 1 : 0));
    setReviewCount((count) => count + (isCorrect ? 0 : 1));
    setMessage('');
    recordAttempt(isCorrect, current.id);
  }, [answer, current, phase, recordAttempt]);

  const nextWord = useCallback((autoPlay = false) => {
    if (phase === 'answering' || phase === 'finished') return;
    if (position >= deck.length - 1) {
      setPhase('finished');
      return;
    }
    autoPlayNextRef.current = autoPlay;
    setPosition((value) => value + 1);
    setAnswer('');
    setPhase('answering');
    setMessage('');
    window.setTimeout(() => inputRef.current?.focus(), 40);
  }, [deck.length, phase, position]);

  useEffect(() => {
    if (phase !== 'correct') return;
    const timer = window.setTimeout(() => nextWord(true), 300);
    return () => window.clearTimeout(timer);
  }, [nextWord, phase]);

  useEffect(() => {
    if (phase !== 'answering' || !autoPlayNextRef.current) return;
    autoPlayNextRef.current = false;
    const timer = window.setTimeout(() => void playAudio(), 30);
    return () => window.clearTimeout(timer);
  }, [current?.audioUrl, phase, playAudio]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.code === 'Space') {
        event.preventDefault();
        void playAudio();
      } else if (event.key === 'Enter') {
        event.preventDefault();
        if (phase === 'answering') checkAnswer();
        else if (phase !== 'finished') nextWord();
      } else if (event.key === 'ArrowRight' && phase !== 'answering') {
        event.preventDefault();
        nextWord();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [checkAnswer, nextWord, phase, playAudio]);

  const accuracy = useMemo(() => {
    const answered = correctCount + reviewCount;
    return answered ? Math.round((correctCount / answered) * 100) : 0;
  }, [correctCount, reviewCount]);

  return (
    <main className="app-shell">
      <audio ref={audioRef} src={current?.audioUrl} preload="metadata" playsInline />
      <header className="topbar">
        <div className="brand-mark">听</div>
        <div>
          <p className="eyebrow">IELTS LISTENING LAB</p>
          <h1>答案词听写训练</h1>
        </div>
        <div className="control-cluster">
          <label htmlFor="round-size">每轮</label>
          <select
            id="round-size"
            value={sessionSize}
            onChange={(event) => setSessionSize(Number(event.target.value))}
          >
            <option value="10">10 词</option>
            <option value="20">20 词</option>
            <option value="50">50 词</option>
            <option value="0">整本</option>
          </select>
          <button className="reset-button" onClick={() => startRound(words, sessionSize)} disabled={!words.length}>
            换一组
          </button>
        </div>
      </header>

      <section className="book-grid" aria-label="选择词书">
        {books.map((item) => {
          const progress = progressByBook[item.id];
          return (
            <button
              className={`book-card ${item.tone} ${item.id === activeBook ? 'active' : ''}`}
              key={item.id}
              onClick={() => setActiveBook(item.id)}
              aria-pressed={item.id === activeBook}
            >
              <span className="book-tag">{item.tag}</span>
              <strong>{item.name}</strong>
              <span>{item.count} 词</span>
              <i>{item.description}</i>
              <small>已掌握 {progress.mastered.length} / {item.count}</small>
            </button>
          );
        })}
      </section>

      <section className="practice-layout">
        <aside className="session-panel">
          <span className="panel-label">本轮进度</span>
          <div className="progress-ring" style={{ background: `conic-gradient(var(--mint) ${roundProgress}%, var(--mint-soft) 0)` }}>
            <div><strong>{phase === 'finished' ? deck.length : Math.min(position + 1, deck.length)}</strong><span>/ {deck.length || '—'}</span></div>
          </div>
          <div className="progress-track"><i style={{ width: `${roundProgress}%` }} /></div>
          <dl>
            <div><dt>正确</dt><dd className="success">{correctCount}</dd></div>
            <div><dt>错误次数</dt><dd>{reviewCount}</dd></div>
            <div><dt>正确率</dt><dd>{accuracy}%</dd></div>
          </dl>
        </aside>

        <section className={`dictation-card phase-${phase}`} aria-busy={loading}>
          <div className="status-row"><span>{book.name}</span><span>英式发音 · {speed.toFixed(2).replace(/0$/, '')}×</span></div>

          {loading ? (
            <div className="state-screen"><span className="loader" /><h2>正在准备词库…</h2></div>
          ) : phase === 'finished' ? (
            <div className="finished-screen">
              <span className="finish-mark">✓</span>
              <p className="eyebrow">ROUND COMPLETE</p>
              <h2>这一轮完成了</h2>
              <strong>{accuracy}%</strong>
              <p>答对 {correctCount} 次，错误 {reviewCount} 次；答错词均已再次拼写</p>
              <button onClick={() => startRound(words, sessionSize)}>再练一组</button>
            </div>
          ) : (
            <>
              <button className="listen-button" onClick={() => void playAudio()} aria-label="播放当前单词音频">
                <span aria-hidden="true">▶</span>
              </button>

              {phase === 'answering' ? (
                <>
                  <h2>听音频，输入你听到的单词</h2>
                  <p className="hint">点击播放，或按空格键再听一遍</p>
                  <div className="answer-row">
                    <input
                      ref={inputRef}
                      aria-label="输入听到的单词"
                      autoComplete="off"
                      autoCapitalize="none"
                      spellCheck={false}
                      value={answer}
                      onChange={(event) => setAnswer(event.target.value)}
                      placeholder="在这里输入答案…"
                    />
                    <button onClick={() => checkAnswer()}>提交答案</button>
                  </div>
                  <button className="skip-button" onClick={() => checkAnswer(true)}>暂时想不起来，查看答案</button>
                </>
              ) : (
                <div className="feedback" role="status" aria-live="polite">
                  <span className="feedback-label">{phase === 'correct' ? '拼写正确' : '正确答案'}</span>
                  {phase === 'incorrect' && answer.trim() && <del>{answer.trim()}</del>}
                  <h2>{current.word}</h2>
                  <p className="pronunciation">{current.pronunciation || '暂无音标'}</p>
                  <p className="definition">{current.definition}</p>
                  {phase === 'incorrect' && <p className="retry-note">这个词已加入本轮末尾，稍后会再次听写。</p>}
                  <button onClick={() => nextWord()}>{position === deck.length - 1 ? '查看本轮结果' : '下一个单词'} <span>→</span></button>
                </div>
              )}
            </>
          )}

          {message && <p className="inline-message" role="alert">{message}</p>}
        </section>

        <aside className="shortcut-panel">
          <span className="panel-label">快捷操作</span>
          <ul>
            <li><kbd>Space</kbd><span>播放音频</span></li>
            <li><kbd>Enter</kbd><span>{phase === 'answering' ? '提交答案' : '下一词'}</span></li>
            <li><kbd>→</kbd><span>下一词</span></li>
          </ul>

          <span className="panel-label speed-label">播放速度</span>
          <div className="speed-switcher" aria-label="播放速度">
            {[0.75, 1, 1.25].map((value) => (
              <button key={value} className={speed === value ? 'selected' : ''} onClick={() => setSpeed(value)}>
                {value}×
              </button>
            ))}
          </div>

          <div className="tip-box"><span>小提示</span><p>拼写正确后会自动播放下一词；答错的词会在本轮末尾再次出现。</p></div>
        </aside>
      </section>
    </main>
  );
}
