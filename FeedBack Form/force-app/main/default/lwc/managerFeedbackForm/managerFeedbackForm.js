import { LightningElement, api, track } from 'lwc';
import submitManagerFeedback from '@salesforce/apex/FeedbackController.submitManagerFeedback';
import { ShowToastEvent } from 'lightning/platformShowToastEvent';
import hasManagerAlreadySubmittedFeedback from '@salesforce/apex/FeedbackController.hasManagerAlreadySubmittedFeedback';
import getManagerFeedbackForManagerView from '@salesforce/apex/FeedbackController.getManagerFeedbackForManagerView';
import hasExecutiveSubmittedTheFeedback from '@salesforce/apex/FeedbackController.hasExecutiveSubmittedTheFeedback';
export default class ManagerFeedbackForm extends LightningElement {
    @track feedbackText = '';
    @track error;
    @track isLoading = false;
    @track alreadySubmitted = false;
    @track _executiveId;
    @track submittedFeedbackText = '';
    @track canSubmit = false;

 @api 
    get executiveId() {
        return this._executiveId;
    }

    set executiveId(value) {
        this._executiveId = value;
        if (value) {
            this.checkIfFeedbackAlreadyGiven();
            this.checkExecutiveFeedback();
        }
    }



checkIfFeedbackAlreadyGiven() {
    this.isLoading = true;
    this.submittedFeedbackText = '';
    hasManagerAlreadySubmittedFeedback({ executiveId: this.executiveId })
        .then(result => {
            this.alreadySubmitted = result;
            if (result) {
                return getManagerFeedbackForManagerView({ executiveId: this._executiveId })
                    .then(feedback => {
                        this.submittedFeedbackText = feedback || 'No feedback text found.';
                    });
            } else {
                this.submittedFeedbackText = '';
            }
        })
        .catch(error => {
            console.error('Error checking feedback submission:', error);
            this.error = error.body?.message;
        })
        .finally(() => {
            this.isLoading = false;
        });
}

checkExecutiveFeedback() {
        hasExecutiveSubmittedTheFeedback({ executiveId: this.executiveId })
            .then(result => {
                this.canSubmit = result; 
                this.isLoading = false;
            })
            .catch(error => {
                this.canSubmit = false;
                this.isLoading = false;
            });
    }


    handleInputChange(event) {
        this.feedbackText = event.target.value;
    }

    handleSubmit() {
        if (!this.feedbackText.trim()) {
            this.dispatchEvent(new ShowToastEvent({
                title: 'Validation Error',
                message: 'Please enter feedback.',
                variant: 'warning'
            }));
            return;
        }

        this.isLoading = true;
        submitManagerFeedback({ executiveId: this.executiveId, feedbackText: this.feedbackText })
            .then(() => {
                this.dispatchEvent(new ShowToastEvent({
                    title: 'Success',
                    message: 'Feedback submitted successfully!',
                    variant: 'success'
                }));
                this.feedbackText = '';
                this.checkIfFeedbackAlreadyGiven();
            })
            .catch(error => {
                this.error = error.body?.message || 'Error submitting feedback';
                this.dispatchEvent(new ShowToastEvent({
                    title: 'Error',
                    message: this.error,
                    variant: 'error'
                }));
            })
            .finally(() => {
                this.isLoading = false;
            });
    }
}