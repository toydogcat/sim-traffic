/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useRef } from 'react';
import katex from 'katex';
import 'katex/dist/katex.min.css';

interface Props {
  /** LaTeX source WITHOUT surrounding $$ delimiters */
  math: string;
  displayMode?: boolean;
  className?: string;
}

export function KaTeXBlock({ math, displayMode = true, className = '' }: Props) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!ref.current) return;
    try {
      katex.render(math, ref.current, {
        displayMode,
        throwOnError: false,
        strict: false,
      });
    } catch (e) {
      if (ref.current) ref.current.textContent = math;
    }
  }, [math, displayMode]);

  return <div ref={ref} className={className} />;
}
