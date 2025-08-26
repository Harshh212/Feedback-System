import { LightningElement, track } from 'lwc';
import getFilteredForms from '@salesforce/apex/FeedbackFormAdminController.getFilteredForms';
import getDepartmentOptions from '@salesforce/apex/FeedbackFormAdminController.getDepartmentOptions';
import getFeedbackResponses from '@salesforce/apex/FeedbackFormAdminController.getFeedbackResponses';
import getTotalUsersInDepartment from '@salesforce/apex/FeedbackFormAdminController.getTotalUsersInDepartment';
import { NavigationMixin } from 'lightning/navigation';

export default class FeedbackFormAdminViewer extends NavigationMixin(LightningElement) {
    @track forms = [];
    @track error;
    @track selectedDepartment = '';
    @track selectedYear = null;
    @track selectedMonth = null;
    @track departmentOptions = [];
    @track yearOptions = [];
    @track monthOptions = [];
    @track showModal = false;
    @track selectedFormId = null;
    @track selectedFormTitle = '';
    @track applicableMonth = '';
    @track userResponses = [];
    @track managerResponses = [];
    @track showUserResponses = true;
    @track showManagerResponses = false;
    @track userSearchTerm = '';
    @track totalUsers = 0;
    @track selectedFormDepartment = '';
    @track selectedFeedbackStatus = 'all';
    @track selectedManagerStatus = 'all';
    @track selectedUserStatus = 'all';
    @track toggleIconName = 'utility:hide';
    @track toggleIconNameManager = 'utility:preview';
    @track selectedRegion = 'all';
    @track selectedBranch = 'all';
    @track selectedCluster = 'all';

        toggleUserResponses() {
            this.showUserResponses = !this.showUserResponses;
            this.toggleIconName = this.toggleIconName === 'utility:hide' ? 'utility:preview' : 'utility:hide';
        }
        toggleManagerResponses() {
            this.showManagerResponses = !this.showManagerResponses;
            this.toggleIconNameManager = this.toggleIconNameManager === 'utility:hide' ? 'utility:preview' : 'utility:hide';
        }

        get userResponseButtonLabel() {
            return this.showUserResponses ? 'Hide User Responses' : 'Show User Responses';
        }
        get managerResponseButtonLabel() {
            return this.showManagerResponses ? 'Hide Manager Responses' : 'Show Manager Responses';
        }


    columns = [
        { label: 'Title', fieldName: 'Title__c' },
        { label: 'Department', fieldName: 'Department__c' },
         {
        label: 'Date',
        fieldName: 'First_Day_Of_The_Applicable_Month__c',
        type: 'date',
        typeAttributes: {
            day: "2-digit",
            month: "2-digit",
            year: "numeric",
            timeZone: "UTC" //  Force UTC to avoid timezone offset
        }
    },
        { label: 'Active', fieldName: 'Active_Flag__c', type: 'boolean',cellAttributes: { alignment: 'center' } },
        {
        type: 'button',
        typeAttributes: {
            label: 'View Responses',
            name: 'viewResponses',
            title: 'Click to view user and manager responses',
            variant: 'brand'
        },
        cellAttributes: { alignment: 'center' }
    }
    ];

    connectedCallback() {
        this.loadDepartments();
        this.loadYearOptions();
        this.loadMonthOptions();
        this.fetchForms();
    }

    loadDepartments() {
        getDepartmentOptions()
            .then(result => {
                this.departmentOptions = [{ label: 'All Departments', value: '' }, ...result.map(dep => ({
                    label: dep,
                    value: dep
                }))];
            })
            .catch(error => {
                this.error = 'Error loading departments';
                console.error(error);
            });
    }

    loadYearOptions() {
        const currentYear = new Date().getFullYear();
        this.yearOptions = [{ label: 'All Years', value: null }];
        for (let i = currentYear; i >= currentYear - 5; i--) {
            this.yearOptions.push({ label: i.toString(), value: i });
        }
    }
    loadMonthOptions() {
    this.monthOptions = [{ label: 'All Months', value: null }];
    const months = [
        'January', 'February', 'March', 'April', 'May', 'June',
        'July', 'August', 'September', 'October', 'November', 'December'
    ];
    months.forEach((m, i) => {
        this.monthOptions.push({ label: m, value: (i + 1).toString() });
    });
}

    handleDepartmentChange(event) {
        this.selectedDepartment = event.detail.value;
        this.fetchForms();
    }

    handleYearChange(event) {
        this.selectedYear = parseInt(event.detail.value, 10);
        if (isNaN(this.selectedYear)) {
            this.selectedYear = null;
        }
        this.fetchForms();
    }

   handleMonthChange(event) {
    this.selectedMonth = event.detail.value; 
    this.fetchForms();
}

    clearFilters() {
        this.selectedDepartment = '';
        this.selectedYear = null;
        this.selectedMonth = null;
        this.fetchForms();
    }

    fetchForms() {
        console.log('📌 Selected filters =>', this.selectedDepartment, this.selectedYear, this.selectedMonth);
        getFilteredForms({ department: this.selectedDepartment, year: this.selectedYear,month: this.selectedMonth ? parseInt(this.selectedMonth, 10) : null  })
            .then(result => {
                this.forms = result;
                this.error = '';
            })
            .catch(err => {
                this.error = 'Error fetching forms';
                console.error(err);
            });
    }
    openModal() {
    this.showModal = true;
    document.body.classList.add('slds-modal-open');
}
    handleRowAction(event) {
    const form = event.detail.row;
    const formId = event.detail.row.Id;
    this.selectedFormId = formId;
    this.selectedFormDepartment = form.Department__c;
    this.selectedFormTitle = form.Title__c;
    this.applicableMonth = form.First_Day_Of_The_Applicable_Month__c;
    
    // this.openModal();

    this.loadTotalUsers();

    getFeedbackResponses({ formId: formId })
        .then(data => {
            this.userResponses = data.userResponses;
            this.managerResponses = data.managerFeedbacks;
        })
        .catch(err => {
            this.error = 'Error fetching responses';
            console.error(err);
        });

        this.openDetailedSummary(formId);
}

openDetailedSummary(formId) {
    this[NavigationMixin.Navigate]({
        type: 'standard__navItemPage',
        attributes: {
            apiName: 'Detailed_Form_Summary' 
        },
        state: {
            c__formId: formId, 
            c__department: this.selectedFormDepartment,
            c__title: this.selectedFormTitle,
            c__applicableMonth: this.applicableMonth 
           
        }
    });
}
closeModal() {
    this.showModal = false;
    this.selectedFormId = null;
    document.body.classList.remove('slds-modal-open');
}

handleUserSearch(event) {
    this.userSearchTerm = event.target.value.toLowerCase();
}

//  Computed getter to return filtered results
get filteredUserResponses() {
    let filtered = this.userResponses;

    // Filter by search term
    if (this.userSearchTerm) {
        filtered = filtered.filter(user =>
            user.userName.toLowerCase().includes(this.userSearchTerm)
        );
    }

    // Filter by user status
    if (this.selectedUserStatus !== 'all') {
        filtered = filtered.filter(user => {
            if (this.selectedUserStatus === 'not_submitted') {
                return user.feedbackStatus === 'Not Submitted';
            }
            if (this.selectedUserStatus === 'waiting_manager') {
                return user.feedbackStatus === 'Submitted' && user.managerStatus === 'Waiting for Manager';
            }
            if (this.selectedUserStatus === 'manager_responded') {
                return user.feedbackStatus === 'Submitted' && user.managerStatus === 'Manager Responded';
            }
            return true;
        });
    }

     // Filter by region
    if (this.selectedRegion && this.selectedRegion !== 'all') {
        filtered = filtered.filter(user =>
            user.region &&
            user.region.toLowerCase() === this.selectedRegion.toLowerCase()
        );
    }

    // Filter by branch
    if (this.selectedBranch && this.selectedBranch !== 'all') {
        filtered = filtered.filter(user =>
            user.branchName &&
            user.branchName.toLowerCase() === this.selectedBranch.toLowerCase()
        );
    }

    // Filter by cluster
    if (this.selectedCluster && this.selectedCluster !== 'all') {
        filtered = filtered.filter(user =>
            user.cluster &&
            user.cluster.toLowerCase() === this.selectedCluster.toLowerCase()
        );
    }

    return filtered;
}

get filteredManagerResponses() {
    let filtered = this.managerResponses;

    // Filter by search term (user name or manager name)
    if (this.userSearchTerm) {
        filtered = filtered.filter(mgr =>
            (mgr.userName && mgr.userName.toLowerCase().includes(this.userSearchTerm)) ||
            (mgr.createdBy && mgr.createdBy.toLowerCase().includes(this.userSearchTerm))
        );
    }

    // Filter by region
    if (this.selectedRegion && this.selectedRegion !== 'all') {
        filtered = filtered.filter(mgr =>
            mgr.region &&
            mgr.region.toLowerCase() === this.selectedRegion.toLowerCase()
        );
    }

    // Filter by branch
    if (this.selectedBranch && this.selectedBranch !== 'all') {
        filtered = filtered.filter(mgr =>
            mgr.branchName &&
            mgr.branchName.toLowerCase() === this.selectedBranch.toLowerCase()
        );
    }

    // Filter by cluster
    if (this.selectedCluster && this.selectedCluster !== 'all') {
        filtered = filtered.filter(mgr =>
            mgr.cluster &&
            mgr.cluster.toLowerCase() === this.selectedCluster.toLowerCase()
        );
    }

    return filtered;
}

// Total unique users (from userResponses)
loadTotalUsers() {
    getTotalUsersInDepartment({ department: this.selectedFormDepartment })
        .then(result => {
            this.totalUsers = result;
        })
        .catch(error => {
            this.totalUsers = 0;
            console.error('Error fetching total users:', error);
        });
}


get usersGivenFeedback() {
    return this.userResponses
        ? this.userResponses.filter(user => user.responses && user.responses.length > 0).length
        : 0;
}

get usersWithManagerResponse() {
    if (!this.userResponses || !this.managerResponses) return 0;
    const userIdsWithManager = new Set(this.managerResponses.map(mgr => mgr.userId));
    return this.userResponses.filter(user => userIdsWithManager.has(user.userId)).length;
}

get feedbackStatusOptions() {
    return [
        { label: 'All', value: 'all' },
        { label: 'Submitted', value: 'Submitted' },
        { label: 'Not Submitted', value: 'Not Submitted' }
    ];
}

get managerStatusOptions() {
    return [
        { label: 'All', value: 'all' },
        { label: 'Manager Responded', value: 'Manager Responded' },
        { label: 'Waiting for Manager', value: 'Waiting for Manager' },
        { label: 'No Manager Status', value: '' }
    ];
}

handleFeedbackStatusChange(event) {
    this.selectedFeedbackStatus = event.detail.value;
}
handleManagerStatusChange(event) {
    this.selectedManagerStatus = event.detail.value;
}

get userStatusOptions() {
    return [
        { label: 'All', value: 'all' },
        { label: 'Not Submitted', value: 'not_submitted' },
        { label: 'Submitted, Waiting for Manager', value: 'waiting_manager' },
        { label: 'Manager Responded', value: 'manager_responded' }
    ];
}

get RegionOptions() {
    return [
        { label: 'All Zones', value: 'all' },
        { label: 'North', value: 'north' },
        { label: 'South', value: 'south' },
        { label: 'East', value: 'east' },
        { label: 'West', value: 'west' }
    ];
}
/*Ahmedabad-Sanand
Select Item 2	
Kadi
Select Item 3	
Kalyan
Select Item 4	
Mumbai-Thane
Select Item 5	
Mumbai-West
Select Item 6	
Panvel */

get BranchOptions() {
    return [
        { label: 'All Branches', value: 'all' },
        { label: 'Mumbai-Thane', value: 'Mumbai-Thane' },
        { label: 'Mumbai-West', value: 'Mumbai-West' },
        { label: 'Kadi', value: 'Kadi' },
        { label: 'Ahmedabad-Sanand', value: 'Ahmedabad-Sanand' },
        { label: 'Kalyan', value: 'Kalyan' },
        { label: 'Panvel', value: 'Panvel' }
    ];
}

get ClusterOptions() {
    return [
        { label: 'All Clusters', value: 'all' },
        { label: 'MUM-1', value: 'MUM-1' },
        { label: 'MUM-2', value: 'MUM-2' },
        { label: 'GJ-1', value: 'GJ-1' },
        { label: 'GJ-2', value: 'GJ-2' }
    ];
}

handleRegionStatusChange(event) {
    this.selectedRegion = event.detail.value;
}

handleBranchStatusChange(event) {
    this.selectedBranch = event.detail.value;
}

handleClusterStatusChange(event) {
    this.selectedCluster = event.detail.value;
}

handleUserStatusChange(event) {
    this.selectedUserStatus = event.detail.value;
    if (
        this.selectedUserStatus === 'not_submitted' ||
        this.selectedUserStatus === 'waiting_manager'
    ) {
        this.showManagerResponses = false;
        this.toggleIconNameManager = 'utility:preview';
    } else {
        this.showManagerResponses = true;
        this.toggleIconNameManager = 'utility:hide'
    }
}
}