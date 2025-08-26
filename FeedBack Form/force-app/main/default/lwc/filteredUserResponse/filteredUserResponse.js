import { LightningElement, track } from 'lwc';
import getUserResponsesByRegion from '@salesforce/apex/FeedbackFormAdminController.getUserResponsesByRegion';

export default class FilteredUserResponse extends LightningElement {
    @track region = 'West';
    @track responses = [];
    @track error;

    regionOptions = [
        { label: 'East', value: 'East' },
        { label: 'West', value: 'West' },
        { label: 'North', value: 'North' },
        { label: 'South', value: 'South' }
    ];

    connectedCallback() {
        this.fetchResponses();
    }

    handleRegionChange(event) {
        this.region = event.detail.value;
        this.fetchResponses();
    }

    fetchResponses() {
        getUserResponsesByRegion({ region: this.region })
            .then(result => {
                this.responses = result;
                this.error = undefined;
            })
            .catch(err => {
                this.responses = [];
                this.error = 'Error fetching responses';
                // Optionally log err for debugging
            });
    }
}