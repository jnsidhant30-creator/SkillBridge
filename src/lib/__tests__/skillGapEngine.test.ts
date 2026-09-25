import { describe, expect, it } from 'vitest';
import { calculateSkillGaps } from '../skillGapEngine';

describe('SkillGapEngine', () => {
  it('1. Perfect/strong match: student >= required gives Strong, gap 0', () => {
    const res = calculateSkillGaps(
      [{ name: 'Java', score: 90 }],
      [{ name: 'Java', score: 80 }]
    );
    expect(res.skills[0].classification).toBe('Strong');
    expect(res.skills[0].gap).toBe(0);
  });

  it('2. Exact boundary: student = required gives Strong, gap 0', () => {
    const res = calculateSkillGaps(
      [{ name: 'Java', score: 80 }],
      [{ name: 'Java', score: 80 }]
    );
    expect(res.skills[0].classification).toBe('Strong');
    expect(res.skills[0].gap).toBe(0);
  });

  it('3. 1-point gap: student 79, required 80 gives Needs Improvement, gap 1', () => {
    const res = calculateSkillGaps(
      [{ name: 'Java', score: 79 }],
      [{ name: 'Java', score: 80 }]
    );
    expect(res.skills[0].classification).toBe('Needs Improvement');
    expect(res.skills[0].gap).toBe(1);
  });

  it('4. 15-point gap boundary: student 65, required 80 gives Needs Improvement, gap 15', () => {
    const res = calculateSkillGaps(
      [{ name: 'Java', score: 65 }],
      [{ name: 'Java', score: 80 }]
    );
    expect(res.skills[0].classification).toBe('Needs Improvement');
    expect(res.skills[0].gap).toBe(15);
  });

  it('5. 16-point gap boundary: student 64, required 80 gives Major Gap, gap 16', () => {
    const res = calculateSkillGaps(
      [{ name: 'Java', score: 64 }],
      [{ name: 'Java', score: 80 }]
    );
    expect(res.skills[0].classification).toBe('Major Gap');
    expect(res.skills[0].gap).toBe(16);
  });

  it('6. Large gap: student 40, required 80 gives Major Gap, gap 40', () => {
    const res = calculateSkillGaps(
      [{ name: 'Java', score: 40 }],
      [{ name: 'Java', score: 80 }]
    );
    expect(res.skills[0].classification).toBe('Major Gap');
    expect(res.skills[0].gap).toBe(40);
  });

  it('7. Missing student skill defaults to 0 and produces Major Gap', () => {
    const res = calculateSkillGaps([], [{ name: 'Python', score: 80 }]);
    expect(res.skills[0].studentScore).toBe(0);
    expect(res.skills[0].gap).toBe(80);
    expect(res.skills[0].classification).toBe('Major Gap');
  });

  it('8. Student score = 0 gives Major Gap', () => {
    const res = calculateSkillGaps(
      [{ name: 'Python', score: 0 }],
      [{ name: 'Python', score: 80 }]
    );
    expect(res.skills[0].gap).toBe(80);
    expect(res.skills[0].classification).toBe('Major Gap');
  });

  it('9. Student score greater than required gives Strong and gap 0', () => {
    const res = calculateSkillGaps(
      [{ name: 'Python', score: 100 }],
      [{ name: 'Python', score: 80 }]
    );
    expect(res.skills[0].gap).toBe(0);
    expect(res.skills[0].classification).toBe('Strong');
  });

  it('10. Required score = 0 is treated as satisfied (gap 0, Strong)', () => {
    const res = calculateSkillGaps(
      [{ name: 'Python', score: 0 }],
      [{ name: 'Python', score: 0 }]
    );
    expect(res.skills[0].gap).toBe(0);
    expect(res.skills[0].classification).toBe('Strong');
  });

  it('11. Negative required score is treated safely as 0 (gap 0, Strong)', () => {
    const res = calculateSkillGaps(
      [{ name: 'Python', score: 10 }],
      [{ name: 'Python', score: -5 }]
    );
    expect(res.skills[0].gap).toBe(0);
    expect(res.skills[0].classification).toBe('Strong');
  });

  it('12. Case-insensitive skill names normalize properly', () => {
    const res = calculateSkillGaps(
      [{ name: 'ReAcT', score: 80 }],
      [{ name: 'react', score: 80 }]
    );
    expect(res.skills.length).toBe(1);
    expect(res.skills[0].classification).toBe('Strong');
  });

  it('13. Whitespace normalization trims input strings', () => {
    const res = calculateSkillGaps(
      [{ name: '  SQL  ', score: 75 }],
      [{ name: 'SQL', score: 80 }]
    );
    expect(res.skills[0].gap).toBe(5);
    expect(res.skills[0].classification).toBe('Needs Improvement');
  });

  it('14. Duplicate student skills use highest score', () => {
    const res = calculateSkillGaps(
      [
        { name: 'Java', score: 40 },
        { name: 'Java', score: 85 },
      ],
      [{ name: 'Java', score: 80 }]
    );
    expect(res.skills[0].studentScore).toBe(85);
    expect(res.skills[0].classification).toBe('Strong');
  });

  it('15. Duplicate required skills deduplicate to highest required score', () => {
    const res = calculateSkillGaps(
      [{ name: 'Docker', score: 50 }],
      [
        { name: 'Docker', score: 60 },
        { name: 'docker', score: 70 },
      ]
    );
    expect(res.skills.length).toBe(1);
    expect(res.skills[0].requiredScore).toBe(70);
    expect(res.skills[0].gap).toBe(20);
    expect(res.skills[0].classification).toBe('Major Gap');
  });

  it('16. Never returns negative gap', () => {
    const res = calculateSkillGaps(
      [{ name: 'Git', score: 95 }],
      [{ name: 'Git', score: 70 }]
    );
    expect(res.skills[0].gap).toBe(0);
  });
});
