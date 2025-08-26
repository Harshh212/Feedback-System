import { LightningElement, api, track } from 'lwc';
import getUserFeedbackResponsesByMonthYear from '@salesforce/apex/FeedbackController.getUserFeedbackResponsesByMonthYear';

export default class FeedbackSubmittedView extends LightningElement {
    @api ratingconfigs;
    @track responses = [];
    @track error;

     @api
set selectedMonth(value) {
    this._selectedMonth = value;
    this.fetchResponses();
}
get selectedMonth() {
    return this._selectedMonth;
}

@api
set selectedYear(value) {
    this._selectedYear = value;
    this.fetchResponses();
}
get selectedYear() {
    return this._selectedYear;
}

    fetchResponses() {
        if (!this.selectedMonth || !this.selectedYear) return;
        getUserFeedbackResponsesByMonthYear({
            year: parseInt(this.selectedYear, 10),
            month: parseInt(this.selectedMonth, 10)
        })
            .then(data => {
                this.responses = data.map(resp => {
                    const labelObj = this.getLabelForValue(resp);
                    return {
                        ...resp,
                        labelForValue: labelObj ? labelObj.label : null,
                        ratingScale: labelObj ? labelObj.scale : null
                    };
                });
                this.error = undefined;
            })
            .catch(error => {
                this.responses = [];
                this.error = error;
            });
    }

    get hasResponses() {
        return this.responses && this.responses.length > 0;
    }

    getLabelForValue(resp) {
        if (!this.ratingconfigs) return null;
        const plainConfigs = JSON.parse(JSON.stringify(this.ratingconfigs));
        const questionType = resp.Question_Lookup__r.Rating_Type__c;
        if (questionType !== 'Icons' && questionType !== 'Star' && questionType !== 'Slider') {
            return null;
        }
        let label = null;
        const config = plainConfigs.find(cfg => cfg.Rating_Display__c === questionType);
        if (questionType === 'Slider') {
            const scale = parseInt(config.Rating_Scale__c, 10) || 5;
            return { label, scale };
        }
        if (!config || !config.IconSet__c) return null;
        const icons = config.IconSet__c.split(',');
        let value = parseInt(resp.Rating_Answer__c, 10);
        const scale = parseInt(config.Rating_Scale__c, 10) || 5;

        if (scale === 10) {
            value = Math.ceil(value / 2); 
        }
        const idx = Math.max(0, Math.min(value - 1, 4));
        if (questionType === 'Star') {
            label = icons.slice(0, value).join('');
        } else {
            label = icons[idx] || null;
        }
        return {
            label,
            scale: config.Rating_Scale__c
        };
    }

    
}