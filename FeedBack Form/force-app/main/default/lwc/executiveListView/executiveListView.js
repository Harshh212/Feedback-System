import { LightningElement, track, wire } from 'lwc';
import getExecutivesByRoleHierarchy from '@salesforce/apex/FeedbackController.getExecutivesByRoleHierarchy';
import getAllRatingConfigs from '@salesforce/apex/FeedbackConfig.getAllRatingConfigs';
export default class ExecutiveListView extends LightningElement {
    @track executives = [];
    @track error;
    @track isLoading = true;
    @track ratingConfigs = [];
    
        connectedCallback() {
                getAllRatingConfigs()
                    .then(configs => {
                        this.ratingConfigs = configs;
                    })
                    .catch(error => {
                        this.error = error.body?.message || error.message;
                    });
            }
    

    @wire(getExecutivesByRoleHierarchy)
    wiredExecs({ error, data }) {
        this.isLoading = false;
        if (data) {
            // Add isExpanded and buttonLabel to each executive
            this.executives = data.map(exec => ({
                ...exec,
                isExpanded: false,
                buttonLabel: 'View Feedback'
            }));
        } else if (error) {
            this.error = error.body?.message || 'Unknown error occurred';
            console.error(error);
        }
    }

    handleExecutiveClick(event) {
        const execId = event.target.dataset.id;
        this.executives = this.executives.map(exec => {
            if (exec.Id === execId) {
                const expanded = !exec.isExpanded;
                return {
                    ...exec,
                    isExpanded: expanded,
                    buttonLabel: expanded ? 'Hide Feedback' : 'View Feedback'
                };
            }
            return exec;
        });
    }
}