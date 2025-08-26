import { LightningElement,track} from 'lwc';
import createFeedbackForm from '@salesforce/apex/FeedbackFormAdminController.createFeedbackForm';
import getDepartmentOptions from '@salesforce/apex/FeedbackFormAdminController.getDepartmentOptions';
import checkIfActiveFormExists from '@salesforce/apex/FeedbackFormAdminController.isActiveFormAlreadyPresent';
import doesFormExistForDate from '@salesforce/apex/FeedbackFormAdminController.doesFormExistForDate';
import getAllRatingConfigs from '@salesforce/apex/FeedbackConfig.getAllRatingConfigs';

export default class FeedbackFormTemplate extends LightningElement {
    @track title = '';
    @track department = '';
    @track startDate = '';
    @track isActive = false;
    @track departmentOptions = [];
    @track successMessage = '';
    @track error = '';
    @track formId;
    @track showCheckbox = true;
    @track ratingConfigs = [];
    @track monthYearValue = '';

    connectedCallback() {
        getDepartmentOptions()
            .then(result => {
                this.departmentOptions = result.map(dep => ({ label: dep, value: dep }));
            })
            .catch(err => {
                this.error = 'Error loading department picklist.';
            });

            getAllRatingConfigs()
                        .then(configs => {
                            this.ratingConfigs = configs;
                        })
                        .catch(error => {
                            this.error = error.body?.message || error.message;
                        });
    }

    handleTitleChange(event) {
        this.title = event.target.value;
    }

    handleDepartmentChange(event) {
        this.showCheckbox = true;
        this.department = event.detail.value;
    }

    handleDateChange(event) {
    const selectedMonthYear = event.target.value;
    this.monthYearValue = selectedMonthYear;
    this.error = '';

    if (!this.department) {
        this.error = '⚠️ Please select a department before selecting date';
        return;
    }

    if (selectedMonthYear) {
        this.startDate = `${selectedMonthYear}-01`;
    } else {
        this.startDate = '';
    }
}

    handleActiveChange(event) {
    const isChecked = event.target.checked;
    
    if (!this.department) {
        this.isActive = false;
        this.error = '⚠️ Please select a department before activating the form.';
        this.showCheckbox = false;
        return;
    }
    
    // Simply set the value without checking
    this.isActive = isChecked;
}

    handleSubmit() {
    this.error = '';
    this.successMessage = '';

    // 1. Check for required fields
    if (!this.title || !this.department || !this.startDate) {
        this.error = '⚠️ Please fill in all required fields.';
        return;
    }

    // 2. Check if a form already exists for department + date
    doesFormExistForDate({ department: this.department, startDate: this.startDate })
        .then(dateExists => {
            if (dateExists) {
                this.error = '⚠️ A form already exists for this department with the selected date.';
                return;
            }

            // 3. If user wants to activate this form, check for existing active one
            if (this.isActive) {
                return checkIfActiveFormExists({ department: this.department }).then(activeExists => {
                    if (activeExists) {
                        this.error = '⚠️ An active form already exists for this department. Save this form as inactive.';
                        return;
                    } else {
                        // No active form exists – proceed
                        this.createFormRecord();
                    }
                });
            } else {
                // isActive is false – no need to check active duplication
                this.createFormRecord();
            }
        })
        .catch(err => {
            console.error(err);
            this.error = '⚠️ Error validating form before submission.';
        });
}
    createFormRecord() {
    createFeedbackForm({
        title: this.title,
        department: this.department,
        startDate: this.startDate,
        isActive: this.isActive
    })
        .then(result => {
            this.successMessage = '✅ Feedback Form Template created successfully!';
            this.title = '';
            this.department = '';
            this.startDate = '';
            this.monthYearValue = '';
            this.isActive = false;
            this.formId = result;
        })
        .catch(err => {
            this.error = err.body?.message || 'Error creating feedback form.';
        });
}

    handleQuestionsSubmitted() {
    window.location.reload();
    }

    get freezeClass() {
    return this.formId ? 'form-freeze' : '';
}
}