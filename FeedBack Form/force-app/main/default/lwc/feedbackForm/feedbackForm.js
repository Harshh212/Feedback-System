import { LightningElement, track,wire } from 'lwc';
import getActiveFormForUser from '@salesforce/apex/FeedbackController.getActiveFormForUser';
import getFormQuestions from '@salesforce/apex/FeedbackController.getFormQuestions';
import submitFeedbackResponses from '@salesforce/apex/FeedbackController.submitFeedbackResponses';
import hasExecutiveSubmittedFeedback from '@salesforce/apex/FeedbackController.hasExecutiveSubmittedFeedback';
import { ShowToastEvent } from 'lightning/platformShowToastEvent';
import getManagerFeedbackForCurrentUser from '@salesforce/apex/FeedbackController.getManagerFeedbackForCurrentUser';
import getRatingConfig from '@salesforce/apex/FeedbackConfig.getRatingConfig';
import getAllRatingConfigs from '@salesforce/apex/FeedbackConfig.getAllRatingConfigs';
import notifyManagerAfterFeedbackRoleHierarchy from '@salesforce/apex/FeedbackController.notifyManagerAfterFeedbackRoleHierarchy';
import USER_ID from '@salesforce/user/Id';
import getManagerFeedbackForCurrentUserByMonthYear from '@salesforce/apex/FeedbackController.getManagerFeedbackForCurrentUserByMonthYear';

export default class FeedbackForm extends LightningElement {
    showThankYou = false;
    @track questions = [];
    @track answers = {};
    @track error;
    @track isLoading = false;
    @track ratings = [1, 2, 3, 4, 5];
    @track submitted = false;
    @track showResponseView = false;
    @track c = false;
    @track managerFeedbackText = '';
    @track showManagerFeedbackView = false;
    @track ratingConfig = {};
    @track ratingDisplayType = 'Icons'; 
    @track isIcon =true;
    @track iconOptions = [];
    @track selectedRatings = {}; 
    @track sliderScale = 5;
    @track sliderValue = 3;
    @track sliderValues = {};
    @track ratingConfigs = [];
    @track selectedMonth = (new Date().getMonth() + 1).toString();
    @track selectedYear = (new Date().getFullYear()).toString();

    monthOptions = [
    { label: 'January', value: '1' }, { label: 'February', value: '2' }, { label: 'March', value: '3' },
    { label: 'April', value: '4' }, { label: 'May', value: '5' }, { label: 'June', value: '6' },
    { label: 'July', value: '7' }, { label: 'August', value: '8' }, { label: 'September', value: '9' },
    { label: 'October', value: '10' }, { label: 'November', value: '11' }, { label: 'December', value: '12' }
];

get yearOptions() {
    const currentYear = new Date().getFullYear();
    const years = [];
    for (let i = currentYear; i >= currentYear - 5; i--) {
        years.push({ label: i.toString(), value: i.toString() });
    }
    return years;
}

handleMonthChange(event) {
    this.selectedMonth = event.detail.value;
    this.refreshManagerFeedback();
}

handleYearChange(event) {
    this.selectedYear = event.detail.value;
    this.refreshManagerFeedback();
}

refreshManagerFeedback() {
    getManagerFeedbackForCurrentUserByMonthYear({
        year: parseInt(this.selectedYear, 10),
        month: parseInt(this.selectedMonth, 10)
    })
    .then(result => {
        this.managerFeedbackText = result;
    })
    .catch(error => {
        this.managerFeedbackText = '';
        this.error = error.body?.message || error.message;
        console.error('Manager feedback fetch error:', error);
    });
}


    connectedCallback() {
        getAllRatingConfigs()
            .then(configs => {
                this.ratingConfigs = configs;
                this.loadFormData();
            })
            .catch(error => {
                this.error = error.body?.message || error.message;
            });
    }

    @wire(hasExecutiveSubmittedFeedback)
    wiredFeedbackStatus({ error, data }) {
        if (data !== undefined) {
            this.showThankYou = data;
            this.isLoading = false;
        } else if (error) {
            console.error('Error checking feedback status', error);
            this.isLoading = false;
        }
    }

    loadFormData() {
        this.isLoading = true;
        this.error = undefined;

        getActiveFormForUser()
            .then(form => {
                if (form) {
                    return getFormQuestions({ formId: form.Id });
                }
                throw new Error('No active form found for your department this month.');
            })
            .then(questionList => {
    this.questions = (questionList || []).map(q => {
        const config = this.ratingConfigs.find(cfg => cfg.Rating_Display__c === q.Rating_Type__c) || {};
        const scale = parseInt(config.Rating_Scale__c, 10) || 5;
        const icons = config.IconSet__c ? config.IconSet__c.split(',') : ['★','★','★','★','★'];
        let itr = 1;
        let iconOptions = [];
        if (q.Input_Type__c === 'Rating' && (q.Rating_Type__c === 'Icons'|| q.Rating_Type__c === 'Star')) {
            if (scale>=10) {
                itr=2;
            }
            for (let i = 1; i <= 5; i++) {
                iconOptions.push({
                    value: i* itr,
                    label: icons[i - 1] || '★',
                    cssClass: 'rating-icon tooltip-container'
                });
            }
        }
        
        let sliderValue = 1;
        if (q.Input_Type__c === 'Rating' && q.Rating_Type__c === 'Slider') {
            sliderValue = 1;
        }
        let picklistOptions = [];
        if (q.Input_Type__c === 'Picklist' && q.Picklist_Values__c) {
            picklistOptions = q.Picklist_Values__c.split(',').map(item => ({
                label: item.trim(),
                value: item.trim()
            }));
        }
        return {
            ...q,
            isText: q.Input_Type__c === 'Text',
            isPicklist: q.Input_Type__c === 'Picklist',
            isIconRating: q.Input_Type__c === 'Rating' && (q.Rating_Type__c === 'Icons' || q.Rating_Type__c === 'Star'),
            isSliderRating: q.Input_Type__c === 'Rating' && q.Rating_Type__c === 'Slider',
            iconOptions,
            picklistOptions,
            sliderValue,
            sliderScale: scale,
        };
    });
})
            .catch(error => {
                this.error = error.body?.message || error.message;
            })
            .finally(() => {
                this.isLoading = false;
            });
    }

    handleIconClick(event) {
        const questionId = event.target.dataset.id;
        const value = parseInt(event.target.dataset.value, 10);
        this.selectedRatings = {
            ...this.selectedRatings,
            [questionId]: value
        };
        this.answers[questionId] = value.toString();
        this.questions = this.questions.map(q => {
            if (q.Id !== questionId) return q;
             if (q.Rating_Type__c === 'Star') {
            return {
                ...q,
                iconOptions: q.iconOptions.map(opt => ({
                    ...opt,
                    cssClass: opt.value <= value ? 'rating-icon selected tooltip-container' : 'rating-icon tooltip-container'
                }))
            };
        } else {
            return {
                ...q,
                iconOptions: q.iconOptions.map(opt => ({
                    ...opt,
                    cssClass: value === opt.value ? 'rating-icon selected tooltip-container' : 'rating-icon tooltip-container'
                }))
            };
        }
        });
    }

    handleSliderChange(event) {
    const questionId = event.target.dataset.id;
    const value = parseInt(event.detail.value, 10);

    this.questions = this.questions.map(q => {
        if (q.Id !== questionId) return q;
        return {
            ...q,
            sliderValue: value
        };
    });
    this.answers[questionId] = value.toString();
}

    get hasQuestions() {
        return this.questions.length > 0;
    }

    get ratingOptions() {  
        return this.ratings.map(r => ({
            label: r.toString(),
            value: r.toString()
        }));
    }

    handleInputChange(event) {
        const questionId = event.target.dataset.id;
        const value = event.target.value;
        this.answers[questionId] = value;
    }

    handleSubmit() {
    const responseList = [];
    let allAnswered = true;
    this.questions.forEach(question => {
        const answer = this.answers[question.Id];
            if (!answer || answer === '') {
            allAnswered = false;
            }
            responseList.push({
                questionId: question.Id,
                answer: answer
            });
    });

     if (!allAnswered) {
        this.dispatchEvent(new ShowToastEvent({
            title: 'Incomplete',
            message: 'Please answer all questions before submitting.',
            variant: 'warning'
        }));
        return;
    }

    console.log('Submitting responses:', JSON.stringify(responseList, null, 2));

    submitFeedbackResponses({ responses: responseList })
        .then(() => {
            notifyManagerAfterFeedbackRoleHierarchy({ employeeId: USER_ID })
            .then(response  => {
        console.group('Feedback Submission Debug Info');
        console.log('=== Employee Info ===');
        console.log('Name:', response.employee);
        console.log('Role ID:', response.employeeRole);
        
        console.log('\n=== Manager Info ===');
        console.log('Name:', response.manager);
        console.log('Email:', response.managerEmail);
        
        console.log('\n=== Email Status ===');
        console.log('Limits:', response.emailLimits);
        console.log('Sent successfully?', response.emailSent);
        if(response.emailError) console.error('Error:', response.emailError);
        console.groupEnd();
        if(response.error) {
            this.dispatchEvent(
                new ShowToastEvent({
                    title: 'Error',
                    message: response.error,
                    variant: 'error'
                })
            );
        }
            })
            .catch(error => {
                console.error('Manager notification failed', error);
            });
            this.dispatchEvent(new ShowToastEvent({
                title: 'Success',
                message: 'Your feedback has been submitted!',
                variant: 'success'
            }));
            this.answers = {};
            this.showThankYou = true;
            window.location.reload();
        })
        .catch(error => {
            console.error('Submission Error:', JSON.stringify(error, null, 2));
            this.dispatchEvent(new ShowToastEvent({
                title: 'Error submitting feedback',
                message: error.body?.message || error.message || 'Unknown error',
                variant: 'error'
            }));
        });
}

get showThankYouMessage() {
    return this.showThankYou || this.submitted;
}

handleViewResponseClick() {
    this.showResponseView = !this.showResponseView;
}

get toggleResponseLabel() {
    return this.showResponseView ? 'Hide Response' : 'View Your Response';
}

handleViewManagerFeedbackClick() {
    this.showManagerFeedbackView = !this.showManagerFeedbackView;
}

get toggleManagerResponseLabel() {
    return this.showManagerFeedbackView ? 'Hide Feedback' : 'View Your Manager Feedback';
}

get computedIconClasses() {
    return this.iconOptions.map(opt => {
        const isSelected = this.selectedRatings[opt.questionId] === opt.value;
        return `rating-icon ${isSelected ? 'selected' : ''}`;
    });
}

countWords(text) {
    if (!text || text.trim() === '') return 0;
    return text.trim().split(/\s+/).length;
}
}