// @vitest-environment jsdom
import React from 'react';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { OpportunityArchitectModal } from '../components/industry/OpportunityArchitectModal';
import { StudentOpportunitiesView } from '../components/student/StudentOpportunitiesView';
import { primaryStudent, demoOpportunities } from '../data/demoData';
import { ApplicationService } from '../services/applicationService';
import { MatchingService } from '../services/matchingService';
import { calculateMatchScore } from '../lib/matchingEngine';

afterEach(() => { cleanup(); vi.restoreAllMocks(); });

it('publishes with a recruiter-selected deadline and keeps the form open on failure', async () => {
 const save = vi.fn().mockRejectedValueOnce(new Error('Publish failed')).mockResolvedValue(undefined);
 const close = vi.fn();
 render(<OpportunityArchitectModal isOpen industryId="company" industryName="Test Company"
   onClose={close} onSave={save} />);
 fireEvent.change(screen.getByLabelText(/Opportunity Title/), {target: {value: 'Web Intern'}});
 fireEvent.change(screen.getByLabelText(/Application deadline/), {target: {value: '2099-05-10'}});
 fireEvent.click(screen.getByText('Publish Opportunity'));
 await screen.findByRole('alert');
 expect(close).not.toHaveBeenCalled();
 fireEvent.click(screen.getByText('Publish Opportunity'));
 await waitFor(() => expect(close).toHaveBeenCalledTimes(1));
 expect(save).toHaveBeenLastCalledWith(expect.objectContaining({status: 'PUBLISHED', deadline: '2099-05-10'}));
});

it('lets the student attach a project before confirming from the catalog', async () => {
 const opportunity = {...demoOpportunities[0], status: 'PUBLISHED' as const, deadline: '2099-05-10', applicationDeadline: '2099-05-10'};
 vi.spyOn(MatchingService, 'calculateOpportunityMatch').mockResolvedValue(calculateMatchScore(primaryStudent, opportunity));
 const apply = vi.spyOn(ApplicationService, 'applyForOpportunityAuthoritative').mockImplementation(async () => {
   throw new Error('Please retry');
 });
 render(<StudentOpportunitiesView opportunities={[opportunity]} student={primaryStudent} applications={[]} />);
 fireEvent.click(screen.getByRole('button', {name: /Apply Now/}));
 expect(apply).not.toHaveBeenCalled();
 fireEvent.change(await screen.findByLabelText(/Project link/), {target: {value: 'https://example.org/work'}});
 fireEvent.click(document.getElementById('modal-confirm-apply-btn')!);
 await waitFor(() => expect(apply).toHaveBeenCalledWith(primaryStudent, expect.objectContaining({id: opportunity.id}),
   expect.objectContaining({projectUrl: 'https://example.org/work'})));
 expect((screen.getByLabelText(/Project link/) as HTMLInputElement).value).toBe('https://example.org/work');
});
