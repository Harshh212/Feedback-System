import { wire, LightningElement, track } from 'lwc';
import getFeedbackResponses from '@salesforce/apex/FeedbackFormAdminController.getFeedbackResponses';
import getTotalUsersInDepartment from '@salesforce/apex/FeedbackFormAdminController.getTotalUsersInDepartment';
import { CurrentPageReference } from 'lightning/navigation';
import { NavigationMixin } from 'lightning/navigation';

export default class DetailedFormSummary extends NavigationMixin(LightningElement) {
    @track formId;
    @track userResponses = [];
    @track userSearchTerm = '';
    @track totalUsers = 0;
    @track usersGivenFeedback = 0;
    @track usersWithManagerResponse = 0;
    @track selectedFormDepartment = '';
    @track selectedUserStatus = 'all';
    @track selectedRegion = 'all';
    @track selectedBranch = 'all';
    @track selectedCluster = 'all';
    @track error;
    @track selectedFormTitle = '';
    @track applicableMonth = '';
    // Add this to your class
@track expandedManagerResponses = {};

connectedCallback() {
    sessionStorage.clear();
    localStorage.clear();
}


// Toggle function
toggleManagerResponse(event) {
    const userId = event.currentTarget.dataset.userid;
    this.userResponses = this.userResponses.map(user =>
        user.userId === userId
            ? { ...user, isManagerExpanded: !user.isManagerExpanded }
            : user
    );
}

toggleUserResponse(event) {
    const userId = event.currentTarget.dataset.userid;
    this.userResponses = this.userResponses.map(user =>
        user.userId === userId
            ? { ...user, isUserExpanded: !user.isUserExpanded }
            : user
    );
}


    @wire(CurrentPageReference)
    getStateParameters(currentPageReference) {
        if (currentPageReference) {
            this.formId = currentPageReference.state.c__formId;
            this.selectedFormDepartment = currentPageReference.state.c__department;
            this.selectedFormTitle = currentPageReference.state.c__title;
            this.applicableMonth = currentPageReference.state.c__applicableMonth;
            this.fetchFormData();
        }
    }

    fetchFormData() {
        if (!this.formId) return;
        getFeedbackResponses({ formId: this.formId })
            .then(data => {
                console.log('Subordinate Roles:', data.subordinateRoles);
                console.log('Subordinate Below Map:', data.subordinateBelowMap);
                this.totalUsers = data.totalUsers;
                this.usersGivenFeedback = data.usersGivenFeedback;
                this.usersWithManagerResponse = data.usersWithManagerResponse;
                this.userResponses = data.userResponses.map(user => ({
                    ...user,
                    isUserExpanded: false,
                    isManagerExpanded: false,
                    managerSectionId: 'mgr-section-' + user.userId,
                    userSectionId: 'user-section-' + user.userId
                }));
            })
            .catch(error => {
                this.error = 'Error fetching responses';
                console.error(error);
            });
    }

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

    handleUserSearch(event) {
        this.userSearchTerm = event.target.value.toLowerCase();
    }

    handleUserStatusChange(event) {
        this.selectedUserStatus = event.detail.value;
    }

    handleRegionStatusChange(event) {
        this.selectedRegion = event.detail.value;
        this.selectedCluster = 'all';
        this.selectedBranch = 'all';
    }

    handleBranchStatusChange(event) {
        this.selectedBranch = event.detail.value;
    }

    handleClusterStatusChange(event) {
        this.selectedCluster = event.detail.value;
        this.selectedBranch = 'all';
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

    get BranchOptions() {
        if (this.selectedRegion && this.selectedRegion !== 'all' && this.selectedCluster && this.selectedCluster !== 'all') {
            const branches = this.zoneClusterBranchMap[this.selectedRegion]?.clusters[this.selectedCluster] || [];
            return [{ label: 'All Branches', value: 'all' }, ...branches.map(b => ({ label: b, value: b }))];
        }
        if (this.selectedRegion && this.selectedRegion !== 'all') {
            let branches = [];
            Object.values(this.zoneClusterBranchMap[this.selectedRegion]?.clusters || {}).forEach(arr => branches.push(...arr));
            return [{ label: 'All Branches', value: 'all' }, ...branches.map(b => ({ label: b, value: b }))];
        }
        let allBranches = [];
        Object.values(this.zoneClusterBranchMap).forEach(zone =>
            Object.values(zone.clusters).forEach(arr => allBranches.push(...arr))
        );
        return [{ label: 'All Branches', value: 'all' }, ...allBranches.map(b => ({ label: b, value: b }))];
    }

    get ClusterOptions() {
        if (this.selectedRegion && this.selectedRegion !== 'all') {
            const clusters = Object.keys(this.zoneClusterBranchMap[this.selectedRegion]?.clusters || {});
            return [{ label: 'All Clusters', value: 'all' }, ...clusters.map(c => ({ label: c, value: c }))];
        }
        let allClusters = [];
        Object.values(this.zoneClusterBranchMap).forEach(zone =>
            allClusters.push(...Object.keys(zone.clusters))
        );
        return [{ label: 'All Clusters', value: 'all' }, ...allClusters.map(c => ({ label: c, value: c }))];
    }

    get filteredUserResponses() {
        let filtered = this.userResponses;

        if (this.userSearchTerm) {
            filtered = filtered.filter(user =>
                user.userName && user.userName.toLowerCase().includes(this.userSearchTerm)
            );
        }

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

        if (this.selectedRegion && this.selectedRegion !== 'all') {
            filtered = filtered.filter(user =>
                user.region &&
                user.region.toLowerCase() === this.selectedRegion.toLowerCase()
            );
        }

        if (this.selectedBranch && this.selectedBranch !== 'all') {
            filtered = filtered.filter(user =>
                user.branchName &&
                user.branchName.toLowerCase() === this.selectedBranch.toLowerCase()
            );
        }

        if (this.selectedCluster && this.selectedCluster !== 'all') {
            filtered = filtered.filter(user =>
                user.cluster &&
                user.cluster.toLowerCase() === this.selectedCluster.toLowerCase()
            );
        }

        return filtered;
    }

    // get usersGivenFeedback() {
    //     return this.userResponses
    //         ? this.userResponses.filter(user => user.responses && user.responses.length > 0).length
    //         : 0;
    // }

    // get usersWithManagerResponse() {
    //     return this.userResponses
    //         ? this.userResponses.filter(user => user.managerFeedback).length
    //         : 0;
    // }

    get formattedApplicableMonth() {
        if (!this.applicableMonth) return '';
        const date = new Date(this.applicableMonth);
        if (isNaN(date.getTime())) return this.applicableMonth;
        const options = { year: 'numeric', month: 'long' };
        return date.toLocaleDateString('en-US', options);
    }

    clearFilters() {
        this.userSearchTerm = '';
        this.selectedRegion = 'all';
        this.selectedBranch = 'all';
        this.selectedCluster = 'all';
        this.selectedUserStatus = 'all';
        this.fetchFormData();
    }

    handleClose() {
        this[NavigationMixin.Navigate]({
            type: 'standard__navItemPage',
            attributes: {
                apiName: 'Admin_Dashboard' 
            }
        });
    }

    zoneClusterBranchMap = {
        north: {
            clusters: {
                'GJ-1': ['Ahmedabad-Sanand','Kadi'],
                'GJ-2': ['Gandhinagar','Mehsana'],
                'GJ-3': ['Vadodara','Surat']
            }
        },
        south: {
            clusters: {
                'S-1': ['BranchD', 'BranchE'],
                'S-2': ['BranchF']
            }
        },
        east: {
            clusters: {
                'E-1': ['BranchG'],
                'E-2': ['BranchH', 'BranchI']
            }
        },
        west: {
            clusters: {
                'MUM-1': ['Mumbai-Thane','Kalyan'],
                'MUM-2': ['Panvel', 'Mumbai-West']
            }
        }
    };
}