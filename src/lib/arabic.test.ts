import fc from 'fast-check';
import { normalize, stem, tokens } from './arabic';

describe('Arabic normalisation for search', () => {
  it('unifies alef forms, taa marbuta, alef maqsura, hamza seats and drops tashkeel/tatweel', () => {
    expect(normalize('الإثبَاتُ')).toBe(normalize('الاثبات'));
    expect(normalize('آمر')).toBe('امر');
    expect(normalize('المحكمة')).toBe(normalize('المحكمه'));
    expect(normalize('دعوى')).toBe(normalize('دعوي'));
    expect(normalize('مسؤولية')).toBe(normalize('مسوولية'));
    expect(normalize('قـــانون')).toBe('قانون');
  });
  it('turns Arabic-Indic digits into Latin ones', () => {
    expect(normalize('م٣٠')).toBe('م30');
  });
  it('strips the article and attached prepositions from longer words, so «بالمحكمة» finds «محكمة»', () => {
    expect(tokens('بالمحكمة والإثبات للشركة')).toEqual(tokens('محكمة اثبات شركة'));
    expect(tokens('الحق')).toEqual(['حق']);
    expect(tokens('ولد')).toEqual(['ولد']); // too short to strip «و»
  });
  it('splits on punctuation and keeps numbers', () => {
    expect(tokens('المادة (30)، م/17')).toEqual(['ماده', '30', 'م', '17']);
  });
});

describe('stem is stable (the same word always ends up the same)', () => {
  it('with or without the article, a word reaches the same stem', () => {
    expect(stem(normalize('الالتزام'))).toBe(stem(normalize('التزام')));
    expect(stem(normalize('الإلغاء'))).toBe(stem(normalize('إلغاء')));
    expect(stem(normalize('بالالتماس'))).toBe(stem(normalize('التماس')));
  });
  it('stemming twice changes nothing (property)', () => {
    fc.assert(fc.property(fc.stringMatching(/^[اأبتثجحخدذرسشصضطظعغفقكلمنهوي]{1,12}$/), (w) => {
      const s = stem(normalize(w));
      expect(stem(s)).toBe(s);
      expect(tokens(tokens(w).join(' '))).toEqual(tokens(w));
    }));
  });
});
