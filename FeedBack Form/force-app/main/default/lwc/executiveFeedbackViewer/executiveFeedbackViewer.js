import { LightningElement, api, track, wire } from 'lwc';
import getUserFeedbackResponsesFromMangerView from '@salesforce/apex/FeedbackController.getUserFeedbackResponsesFromMangerView';
import getAllRatingConfigs from '@salesforce/apex/FeedbackConfig.getAllRatingConfigs';
export default class ExecutiveFeedbackViewer extends LightningElement {
    @api executiveId;
    @track responses = [];
    @track error;
    @track isLoading = true;
     _ratingconfigs;
     _rawResponses = [];

    @api
    get ratingconfig() {
        return this._ratingconfigs;
    }
    set ratingconfig(value) {
        this._ratingconfigs = value;
        this.attachScalesToResponses();
    }

    @wire(getUserFeedbackResponsesFromMangerView, { userId: '$executiveId' })
    wiredResponses({ error, data }) {
        if (data) {
            this._rawResponses = data;
            this.attachScalesToResponses();
            this.isLoading = false;
        } else if (error) {
            this.error = error.body?.message || 'Error fetching feedback';
            this.isLoading = false;
            console.error(error);
        }
    }

    attachScalesToResponses() {
    if (!this.ratingconfig || !this._rawResponses.length) {
        console.log('No configs or no responses to map');
        return;
    }
    this.responses = this._rawResponses.map(res => {
        const questionType = res.Question_Lookup__r.Rating_Type__c;
        const config = this.ratingconfig.find(cfg => cfg.Rating_Display__c === questionType);
        const scale = config && config.Rating_Scale__c ? config.Rating_Scale__c : null;
        console.log(`Attaching scale ${scale} to response for question type ${questionType}`);
        return { ...res, ratingScale: scale };
    });
    console.log('Mapped responses:', this.responses);
}

    get showNoFeedback() {
        return !this.isLoading && this.responses && this.responses.length === 0;
    }
}