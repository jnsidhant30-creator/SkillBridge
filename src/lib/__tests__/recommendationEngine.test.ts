import { describe, expect, it } from 'vitest';
import { generateRecommendations } from '../recommendationEngine';
import { calculateSkillGaps } from '../skillGapEngine';

describe('RecommendationEngine', () => {
  it('1. Major Gap produces HIGH priority', () => {
    const gaps = calculateSkillGaps(
      [{ name: 'Python', score: 40 }],
      [{ name: 'Python', score: 80 }]
    );
    const recs = generateRecommendations(gaps);
    expect(recs.recommendations[0].priority).toBe('HIGH');
  });

  it('2. Needs Improvement produces MEDIUM priority', () => {
    const gaps = calculateSkillGaps(
      [{ name: 'React', score: 72 }],
      [{ name: 'React', score: 80 }]
    );
    const recs = generateRecommendations(gaps);
    expect(recs.recommendations[0].priority).toBe('MEDIUM');
  });

  it('3. Strong skill is excluded from remediation recommendations', () => {
    const gaps = calculateSkillGaps(
      [
        { name: 'Java', score: 90 },
        { name: 'React', score: 65 },
      ],
      [
        { name: 'Java', score: 80 },
        { name: 'React', score: 80 },
      ]
    );
    const recs = generateRecommendations(gaps);
    expect(recs.recommendations.length).toBe(1);
    expect(recs.recommendations[0].skillName).toBe('React');
  });

  it('4. All Strong skills produce zero recommendations', () => {
    const gaps = calculateSkillGaps(
      [{ name: 'Java', score: 85 }],
      [{ name: 'Java', score: 80 }]
    );
    const recs = generateRecommendations(gaps);
    expect(recs.recommendations.length).toBe(0);
    expect(recs.totalRecommendations).toBe(0);
  });

  it('5. Empty input produces zero recommendations safely', () => {
    const gaps = calculateSkillGaps([], []);
    const recs = generateRecommendations(gaps);
    expect(recs.recommendations.length).toBe(0);
    expect(recs.totalRecommendations).toBe(0);
  });

  it('6. Larger gap appears before smaller gap within same priority', () => {
    const gaps = calculateSkillGaps(
      [
        { name: 'Python', score: 30 }, // gap 50
        { name: 'Docker', score: 50 }, // gap 30
      ],
      [
        { name: 'Python', score: 80 },
        { name: 'Docker', score: 80 },
      ]
    );
    const recs = generateRecommendations(gaps);
    expect(recs.recommendations[0].skillName).toBe('Python');
    expect(recs.recommendations[1].skillName).toBe('Docker');
  });

  it('7. HIGH priority appears before MEDIUM priority', () => {
    const gaps = calculateSkillGaps(
      [
        { name: 'React', score: 70 }, // gap 10 -> MEDIUM
        { name: 'Python', score: 40 }, // gap 40 -> HIGH
      ],
      [
        { name: 'React', score: 80 },
        { name: 'Python', score: 80 },
      ]
    );
    const recs = generateRecommendations(gaps);
    expect(recs.recommendations[0].skillName).toBe('Python');
    expect(recs.recommendations[0].priority).toBe('HIGH');
    expect(recs.recommendations[1].skillName).toBe('React');
    expect(recs.recommendations[1].priority).toBe('MEDIUM');
  });

  it('8. Equal priority and equal gap uses alphabetical tie-breaker', () => {
    const gaps = calculateSkillGaps(
      [
        { name: 'Zookeeper', score: 40 }, // gap 40 -> HIGH
        { name: 'Ansible', score: 40 }, // gap 40 -> HIGH
      ],
      [
        { name: 'Zookeeper', score: 80 },
        { name: 'Ansible', score: 80 },
      ]
    );
    const recs = generateRecommendations(gaps);
    expect(recs.recommendations[0].skillName).toBe('Ansible');
    expect(recs.recommendations[1].skillName).toBe('Zookeeper');
  });

  it('9. Reason string contains actual skill name and points gap', () => {
    const gaps = calculateSkillGaps(
      [{ name: 'Spring Boot', score: 40 }],
      [{ name: 'Spring Boot', score: 70 }]
    );
    const recs = generateRecommendations(gaps);
    expect(recs.recommendations[0].reason).toBe(
      'Spring Boot is 30 points below the required skill level.'
    );
  });
});
