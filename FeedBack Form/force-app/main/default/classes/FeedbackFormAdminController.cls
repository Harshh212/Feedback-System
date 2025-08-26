public with sharing class FeedbackFormAdminController {
    @AuraEnabled
    public static Id createFeedbackForm(String title, String department, Date startDate, Boolean isActive){
        try {
            Feedback_Form__c form = new Feedback_Form__c(
            Title__c = title,
            Department__c = department,
            First_Day_Of_The_Applicable_Month__c = startDate,
            Active_Flag__c = isActive
        );

        insert form;
        return form.Id;
        } catch (Exception e) {
            throw new AuraHandledException(e.getMessage());
        }
    }
    @AuraEnabled(cacheable=true)
    public static List<String> getDepartmentOptions() {
        // Return distinct values or hardcoded if picklist values are fixed
        return new List<String>{'Human Resources','Sales','Technical'};
    }

    @AuraEnabled
public static void insertFeedbackQuestions(List<Map<String, Object>> questions) {
    List<FeedbackQuestion__c> recordsToInsert = new List<FeedbackQuestion__c>();

    for (Map<String, Object> q : questions) {
        try {
            FeedbackQuestion__c question = new FeedbackQuestion__c();

            if (q.containsKey('Question_Text__c')) {
                question.Question_Text__c = (String) q.get('Question_Text__c');
            }

            if (q.containsKey('Input_Type__c')) {
                question.Input_Type__c = (String) q.get('Input_Type__c');
            }

            if (q.containsKey('Picklist_Values__c')) {
                question.Picklist_Values__c = (String) q.get('Picklist_Values__c');
            }

            if (q.containsKey('Rating_Type__c')) {
            question.Rating_Type__c = (String) q.get('Rating_Type__c');
            }

            if (q.containsKey('Feedback_Form__c')) {
                question.Feedback_Form__c = (String) q.get('Feedback_Form__c');
            }

            recordsToInsert.add(question);
        } catch (Exception e) {
            throw new AuraHandledException('Error processing question input: ' + e.getMessage());
        }
    }

    if (!recordsToInsert.isEmpty()) {
        try {
            insert recordsToInsert;
        } catch (DmlException dml) {
            throw new AuraHandledException('Failed to insert questions: ' + dml.getDmlMessage(0));
        }
    }
}
@AuraEnabled
public static Boolean isActiveFormAlreadyPresent(String department) {
    List<Feedback_Form__c> existingForms = [
        SELECT Id 
        FROM Feedback_Form__c 
        WHERE Department__c = :department AND Active_Flag__c = TRUE
        LIMIT 1
    ];
    return !existingForms.isEmpty();
}

@AuraEnabled
public static Boolean doesFormExistForDate(String department, Date startDate) {
    return [
        SELECT COUNT() 
        FROM Feedback_Form__c 
        WHERE Department__c = :department 
        AND First_Day_Of_The_Applicable_Month__c = :startDate
        LIMIT 1
    ] > 0;
}


@AuraEnabled(cacheable=true)
public static List<Feedback_Form__c> getFilteredForms(String department, Integer year, Integer month) {
    List<Feedback_Form__c> results;

     if (String.isNotBlank(department) && year != null && month != null) {
        System.debug('🔎 Applying Department + Year + Month Filter');
        results = [
            SELECT Id, Title__c, Department__c,First_Day_Of_The_Applicable_Month__c, Active_Flag__c
            FROM Feedback_Form__c
            WHERE Department__c = :department
              AND CALENDAR_YEAR(First_Day_Of_The_Applicable_Month__c) = :year
              AND CALENDAR_MONTH(First_Day_Of_The_Applicable_Month__c) = :month
            ORDER BY First_Day_Of_The_Applicable_Month__c DESC
        ];
    } else if (String.isNotBlank(department) && year != null) {
        results = [
            SELECT Id, Title__c, Department__c, First_Day_Of_The_Applicable_Month__c, Active_Flag__c
            FROM Feedback_Form__c
            WHERE Department__c = :department
              AND CALENDAR_YEAR(First_Day_Of_The_Applicable_Month__c) = :year
            ORDER BY First_Day_Of_The_Applicable_Month__c DESC
        ];
    } else if (String.isNotBlank(department) && month != null) {
        results = [
            SELECT Id, Title__c, Department__c, First_Day_Of_The_Applicable_Month__c, Active_Flag__c
            FROM Feedback_Form__c
            WHERE Department__c = :department
              AND CALENDAR_MONTH(First_Day_Of_The_Applicable_Month__c) = :month
            ORDER BY First_Day_Of_The_Applicable_Month__c DESC
        ];
    } else if (String.isNotBlank(department)) {
        results = [
            SELECT Id, Title__c, Department__c, First_Day_Of_The_Applicable_Month__c, Active_Flag__c
            FROM Feedback_Form__c
            WHERE Department__c = :department
            ORDER BY First_Day_Of_The_Applicable_Month__c DESC
        ];
    } else if (year != null && month != null) {
        results = [
            SELECT Id, Title__c, Department__c, First_Day_Of_The_Applicable_Month__c, Active_Flag__c
            FROM Feedback_Form__c
            WHERE CALENDAR_YEAR(First_Day_Of_The_Applicable_Month__c) = :year
              AND CALENDAR_MONTH(First_Day_Of_The_Applicable_Month__c) = :month
            ORDER BY First_Day_Of_The_Applicable_Month__c DESC
        ];
    } else if (year != null) {
        results = [
            SELECT Id, Title__c, Department__c, First_Day_Of_The_Applicable_Month__c, Active_Flag__c
            FROM Feedback_Form__c
            WHERE CALENDAR_YEAR(First_Day_Of_The_Applicable_Month__c) = :year
            ORDER BY First_Day_Of_The_Applicable_Month__c DESC
        ];
    } else if (month != null) {
        results = [
            SELECT Id, Title__c, Department__c, First_Day_Of_The_Applicable_Month__c, Active_Flag__c
            FROM Feedback_Form__c
            WHERE CALENDAR_MONTH(First_Day_Of_The_Applicable_Month__c) = :month
            ORDER BY First_Day_Of_The_Applicable_Month__c DESC
        ];
    } else {
        results = [
            SELECT Id, Title__c, Department__c, First_Day_Of_The_Applicable_Month__c, Active_Flag__c
            FROM Feedback_Form__c
            ORDER BY First_Day_Of_The_Applicable_Month__c DESC
        ];
    }

    System.debug('✅ Forms returned: ' + results.size());
    return results;
}

  @AuraEnabled(cacheable=false)
    public static Map<String, Object> getFeedbackResponses(Id formId) {
    Map<String, Object> result = new Map<String, Object>();
     Map<Id, String> subordinateRolesMap = new Map<Id, String>();
     Map<Id, String> subordinateBelowMap = new Map<Id, String>();

    // 1. Get the form's department
    Feedback_Form__c form = [
        SELECT Department__c FROM Feedback_Form__c WHERE Id = :formId LIMIT 1
    ];
    String department = form.Department__c;

            Id currentUserId = UserInfo.getUserId();
        User currentUser = [SELECT Id, UserRoleId, UserRole.Name FROM User WHERE Id = :currentUserId LIMIT 1];
        String currentRoleName = currentUser.UserRole != null ? currentUser.UserRole.Name : '';
        Id currentRoleId = currentUser.UserRoleId;

        Set<Id> userIdsToInclude = new Set<Id>();

        if(currentRoleName == 'Admin') {
    // All users in department
    for(User u : [SELECT Id FROM User WHERE Department__c = :department]) {
        userIdsToInclude.add(u.Id);
    }
} else {
    // Get all subordinate roles
    Set<Id> subordinateRoleIds = getSubordinateRoleIds(currentRoleId);
    if (!subordinateRoleIds.isEmpty()) {
    for (UserRole ur : [SELECT Id, Name FROM UserRole WHERE Id IN :subordinateRoleIds]) {
        subordinateRolesMap.put(ur.Id, ur.Name);
    }
}
    if(!subordinateRoleIds.isEmpty()) {
        for(User u : [SELECT Id,Name FROM User WHERE UserRoleId IN :subordinateRoleIds AND Department__c = :department]) {
            userIdsToInclude.add(u.Id);
            subordinateBelowMap.put(u.Id, u.Name);
        }
    }

    userIdsToInclude.add(currentUserId);
}
        Map<Id, User> allUsers = new Map<Id, User>(
            [SELECT Id, Name FROM User WHERE Id IN :userIdsToInclude]
        );

   Map<Id, String> userIdToRegion = new Map<Id, String>();
    Map<Id, String> userIdToCluster = new Map<Id, String>();
    Map<Id, String> userIdToBranchName = new Map<Id, String>();

    List<User_Branch_Allocation__c> allocations = [
        SELECT User__c, Branch__r.Region__c,
        Branch__r.Cluster__c,Branch__r.Name
        FROM User_Branch_Allocation__c
        WHERE User__c IN :allUsers.keySet()
    ];

    for (User_Branch_Allocation__c alloc : allocations) {
        if (alloc.Branch__r.Region__c != null) {
            userIdToRegion.put(alloc.User__c, alloc.Branch__r.Region__c);
        }
        if (alloc.Branch__r.Cluster__c != null) {
            userIdToCluster.put(alloc.User__c, alloc.Branch__r.Cluster__c);
        }
        if (alloc.Branch__r.Name != null) {
            userIdToBranchName.put(alloc.User__c, alloc.Branch__r.Name);
        }
    }

    // 3. Fetch user feedback responses
    List<Feedback_Response__c> rawResponses = [
        SELECT Id, Responder__r.Id, Responder__r.Name, Question_Lookup__r.Question_Text__c, Rating_Answer__c
        FROM Feedback_Response__c
        WHERE Question_Lookup__r.Feedback_Form__c = :formId
        AND Responder__r.Id IN :userIdsToInclude
        ORDER BY Responder__r.Name
    ];

    // 4. Fetch manager feedbacks
    List<Manager_Feedback__c> managerFeedbacks = [
        SELECT Id, User__c, User__r.Name, Manager_Feedback__c, Date__c, CreatedBy.Name
        FROM Manager_Feedback__c
        WHERE Feedback_Form__c = :formId
        AND User__c IN :userIdsToInclude
        ORDER BY User__r.Name
    ];
    // Build a set of userIds who have manager feedback
    Set<Id> usersWithManagerFeedback = new Set<Id>();
    for (Manager_Feedback__c mf : managerFeedbacks) {
        if (mf.User__c != null) usersWithManagerFeedback.add(mf.User__c);
    }

     Map<Id, Map<String, Object>> userIdToManagerFeedback = new Map<Id, Map<String, Object>>();
    for (Manager_Feedback__c mf : managerFeedbacks) {
        userIdToManagerFeedback.put(mf.User__c, new Map<String, Object>{
            'id'         => mf.Id,
            'userId'     => mf.User__c,
            'userName'   => mf.User__r.Name,
            'managerFeedback' => mf.Manager_Feedback__c,
            'date'       => mf.Date__c,
            'createdBy'  => mf.CreatedBy != null ? mf.CreatedBy.Name : null,
            'region'     => userIdToRegion.containsKey(mf.User__c) ? userIdToRegion.get(mf.User__c) : null,
            'cluster'    => userIdToCluster.containsKey(mf.User__c) ? userIdToCluster.get(mf.User__c) : null,
            'branchName' => userIdToBranchName.containsKey(mf.User__c) ? userIdToBranchName.get(mf.User__c) : null
        });
    }

    // 5. Group feedback responses by user
    Map<Id, Map<String, Object>> groupedResponses = new Map<Id, Map<String, Object>>();
    for (Feedback_Response__c resp : rawResponses) {
        if (!groupedResponses.containsKey(resp.Responder__r.Id)) {
            groupedResponses.put(resp.Responder__r.Id, new Map<String, Object>{
                'userId' => resp.Responder__r.Id,
                'userName' => resp.Responder__r.Name,
                'region'    => userIdToRegion.containsKey(resp.Responder__r.Id) ? userIdToRegion.get(resp.Responder__r.Id) : null,
                'cluster'   => userIdToCluster.containsKey(resp.Responder__r.Id) ? userIdToCluster.get(resp.Responder__r.Id) : null,
                'branchName'=> userIdToBranchName.containsKey(resp.Responder__r.Id) ? userIdToBranchName.get(resp.Responder__r.Id) : null,
                'responses' => new List<Map<String, String>>(),
                'feedbackStatus' => 'Submitted',
                'managerStatus' => userIdToManagerFeedback.containsKey(resp.Responder__r.Id) ? 'Manager Responded' : 'Waiting for Manager Response',
                'managerFeedback' => userIdToManagerFeedback.containsKey(resp.Responder__r.Id) ? userIdToManagerFeedback.get(resp.Responder__r.Id) : null
            });
        }
        List<Map<String, String>> answerList = (List<Map<String, String>>) groupedResponses.get(resp.Responder__r.Id).get('responses');
        answerList.add(new Map<String, String>{
            'question' => resp.Question_Lookup__r.Question_Text__c,
            'answer' => resp.Rating_Answer__c
        });
    }

    // 6. Add users who have not submitted feedback
    for (Id userId : userIdsToInclude) {
        if (!groupedResponses.containsKey(userId)) {
            groupedResponses.put(userId, new Map<String, Object>{
                'userId' => userId,
                'userName' => allUsers.get(userId).Name,
                'region'    => userIdToRegion.containsKey(userId) ? userIdToRegion.get(userId) : null,
                'cluster'   => userIdToCluster.containsKey(userId) ? userIdToCluster.get(userId) : null,
                'branchName'=> userIdToBranchName.containsKey(userId) ? userIdToBranchName.get(userId) : null,
                'responses' => new List<Map<String, String>>(),
                'feedbackStatus' => 'Not Submitted',
                'managerStatus' => '',
                'managerFeedback' => null
            });
        }
    }

    // result.put('userResponses', groupedResponses.values());
    // result.put('managerFeedbacks', FmanagerFeedbacks);
    result.put('userResponses', groupedResponses.values());
    result.put('subordinateRoles', subordinateRolesMap);
    // After you have userIdsToInclude and userResponses built
    result.put('totalUsers', userIdsToInclude.size());

    // Users who have submitted feedback
    Integer usersGivenFeedback = 0;
    for (Map<String, Object> userResp : groupedResponses.values()) {
        List<Map<String, String>> responses = (List<Map<String, String>>)userResp.get('responses');
        if (responses != null && !responses.isEmpty()) {
            usersGivenFeedback++;
        }
    }
    result.put('usersGivenFeedback', usersGivenFeedback);

    // Users with manager response
    Integer usersWithManagerResponse = 0;
    for (Map<String, Object> userResp : groupedResponses.values()) {
        String managerStatus = (String)userResp.get('managerStatus');
        if (managerStatus == 'Manager Responded') {
            usersWithManagerResponse++;
        }
    }
    result.put('usersWithManagerResponse', usersWithManagerResponse);
    try {
    // ...your subordinateBelowMap logic...
    result.put('subordinateBelowMap', subordinateBelowMap);
} catch (Exception e) {
    System.debug('Error building subordinateBelowMap: ' + e.getMessage());
    result.put('subordinateBelowMap', new Map<Id, String>());
}
    return result;
}


public static Set<Id> getSubordinateRoleIds(Id roleId) {
    Set<Id> result = new Set<Id>();
    List<UserRole> childRoles = [SELECT Id FROM UserRole WHERE ParentRoleId = :roleId];
    for (UserRole ur : childRoles) {
        result.add(ur.Id);
        result.addAll(getSubordinateRoleIds(ur.Id));
    }
    return result;
}

@AuraEnabled(cacheable=true)
public static Integer getTotalUsersInDepartment(String department) {
    if (String.isBlank(department)) return 0;
    return [
        SELECT COUNT()
        FROM User
        WHERE Department__c = :department
    ];
}

@AuraEnabled(cacheable=true)
public static List<Feedback_Response__c> getUserResponsesByRegion(String region) {
    // 1. Get all branches in the region
    List<Branch__c> branches = [SELECT Id FROM Branch__c WHERE Region__c = :region];
    if (branches.isEmpty()) return new List<Feedback_Response__c>();
    Set<Id> branchIds = new Set<Id>();
    for (Branch__c b : branches) branchIds.add(b.Id);

    // 2. Get all users allocated to those branches
    List<User_Branch_Allocation__c> allocations = [
        SELECT User__c FROM User_Branch_Allocation__c WHERE Branch__c IN :branchIds
    ];
    Set<Id> userIds = new Set<Id>();
    for (User_Branch_Allocation__c alloc : allocations) userIds.add(alloc.User__c);

    if (userIds.isEmpty()) return new List<Feedback_Response__c>();

    // 3. Get all active forms
    List<Feedback_Form__c> activeForms = [
        SELECT Id FROM Feedback_Form__c WHERE Active_Flag__c = TRUE
    ];
    Set<Id> activeFormIds = new Set<Id>();
    for (Feedback_Form__c form : activeForms) activeFormIds.add(form.Id);

    if (activeFormIds.isEmpty()) return new List<Feedback_Response__c>();

    // 4. Get all questions for those active forms
    List<FeedbackQuestion__c> questions = [
        SELECT Id FROM FeedbackQuestion__c WHERE Feedback_Form__c IN :activeFormIds
    ];
    Set<Id> questionIds = new Set<Id>();
    for (FeedbackQuestion__c q : questions) questionIds.add(q.Id);

    if (questionIds.isEmpty()) return new List<Feedback_Response__c>();

    // 5. Get responses for those users, for questions in active forms
    return [
        SELECT Id, Rating_Answer__c, Question_Lookup__r.Question_Text__c,
               Question_Lookup__r.Rating_Type__c, Responder__r.Name,
               Question_Lookup__r.Feedback_Form__c
        FROM Feedback_Response__c
        WHERE Responder__c IN :userIds
        AND Question_Lookup__c IN :questionIds
        ORDER BY Responder__r.Name
    ];
}
}