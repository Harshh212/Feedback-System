import { LightningElement, api, track } from 'lwc';
import insertFeedbackQuestions from '@salesforce/apex/FeedbackFormAdminController.insertFeedbackQuestions';
import { ShowToastEvent } from 'lightning/platformShowToastEvent';

export default class FeedbackQuestionAdder extends LightningElement {
    @api feedbackFormId; 
    @track questionList = [];
    nextId = 1;
    @api ratingconfigs; 

    inputTypeOptions = [
        { label: 'Text', value: 'Text' },
        { label: 'Picklist', value: 'Picklist' },
        { label: 'Rating', value: 'Rating' }
    ];

    ratingTypeOptions = [
        { label: 'Icons', value: 'Icons' },
        { label: 'Slider', value: 'Slider' },
        { label: 'Star', value: 'Star' }
    ];

    connectedCallback() {
        this.addQuestion(); 
    }

    addQuestion() {
        this.questionList = [
            ...this.questionList,
            {
                id: this.nextId++,
                questionText: '',
                inputType: '',
                picklistValues: '',
                showPicklist: false,
                ratingType: '',
                showRatingType: false,
            }
        ];
    }

    removeQuestion(event) {
        const idToRemove = parseInt(event.target.dataset.id, 10);
        this.questionList = this.questionList.filter(q => q.id !== idToRemove);
    }

    handleChange(event) {
        const field = event.target.name;
        const id = parseInt(event.target.dataset.id, 10);
        const value = event.target.value;

        this.questionList = this.questionList.map(q => {
            if (q.id === id) {
                const updated = { ...q, [field]: value };
                if (field === 'inputType') {
                    updated.showPicklist = (value === 'Picklist');
                    updated.showRatingType = (value === 'Rating');
                    if (value !== 'Rating') {
                        updated.ratingType = '';
                        updated.iconSet = [];
                    }
                }
                        if (field === 'ratingType') {
                        updated.ratingType = value;
                        this.updateIconSetForQuestion(updated);
                    }
                return updated;
            }
            return q;
        });
    }

    updateIconSetForQuestion(q) {
    if (!this.ratingconfigs || !q.ratingType) {
        q.iconSet = [];
        q.scale = '';
        return;
    }
    const config = this.ratingconfigs.find(cfg => cfg.Rating_Display__c === q.ratingType);
    q.iconSet = config && config.IconSet__c
        ? config.IconSet__c.split(',').map(icon => icon.trim())
        : [];
        q.scale = config && config.Rating_Scale__c ? config.Rating_Scale__c : '';
        this.questionList = [...this.questionList];
}

    submitQuestions() {

         if (this.questionList.length === 0) {
            this.dispatchEvent(
                new ShowToastEvent({
                    title: 'Validation Error',
                    message: 'Please add at least one question before submitting.',
                    variant: 'warning'
                })
            );
            return;
        }
        const questionsToSave = [];

        for (let q of this.questionList) {
            if (!q.questionText || !q.inputType) {
                this.dispatchEvent(
                new ShowToastEvent({
                    title: 'Validation Error',
                    message: 'Please fill in Question Text and Input Type for all questions.',
                    variant: 'warning'
                })
            );

                return;
            }

            if (q.inputType === 'Picklist' && !q.picklistValues) {
                this.dispatchEvent(
                new ShowToastEvent({
                    title: 'Missing Picklist Values',
                    message: 'Picklist values are required for Picklist type questions.',
                    variant: 'warning'
                })
                );
                return;
            }

            if (q.inputType === 'Rating' && !q.ratingType) {
                this.dispatchEvent(
                    new ShowToastEvent({
                        title: 'Missing Rating Type',
                        message: 'Please select a Rating Type (Icons or Slider) for Rating questions.',
                        variant: 'warning'
                    })
                );
                return;
            }

            questionsToSave.push({
                Question_Text__c: q.questionText,
                Input_Type__c: q.inputType,
                Picklist_Values__c: q.inputType === 'Picklist' ? q.picklistValues : '',
                Rating_Type__c: q.inputType === 'Rating' ? q.ratingType : '',
                Feedback_Form__c: this.feedbackFormId
            });
        }

        insertFeedbackQuestions({ questions: questionsToSave })
            .then(() => {
                this.dispatchEvent(
                new ShowToastEvent({
                    title: 'Success',
                    message: 'Questions submitted successfully!',
                    variant: 'success'
                })
            );

                this.questionList = [];
                this.addQuestion();
                this.dispatchEvent(new CustomEvent('questionsubmitted'));
            })
            .catch(error => {
                console.error('Error saving questions:', error);
                this.dispatchEvent(
                new ShowToastEvent({
                    title: 'Error',
                    message: 'Error saving questions: ' + (error.body?.message || error.message),
                    variant: 'error'
                })
            );
            });
    }
}