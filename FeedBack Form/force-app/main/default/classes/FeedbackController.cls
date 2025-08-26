public with sharing class FeedbackController {

    @AuraEnabled(cacheable=true)
    public static Feedback_Form__c getActiveFormForUser() {
        try {
            // Get current user's department
            User currentUser = [
                SELECT Department__c FROM User 
                WHERE Id = :UserInfo.getUserId()
                LIMIT 1
            ];

            // Verify user has a department set
            if(currentUser.Department__c == null) {
                throw new AuraHandledException('User department is not set');
            }

            // Find an active feedback form for that department and month
            return [
                SELECT Id,
                       Name,                    // Auto-generated name field
                       Title__c,                // Custom title field
                       First_Day_Of_The_Applicable_Month__c,  // Date field
                       Department__c,           // Department picklist
                       Active_Flag__c           // Active status checkbox
                FROM Feedback_Form__c
                WHERE Active_Flag__c = TRUE
                AND Department__c = :currentUser.Department__c
                LIMIT 1
            ];
            
        } catch(Exception e) {
            throw new AuraHandledException('Error retrieving feedback form: ' + e.getMessage());
        }
    }

    @AuraEnabled(cacheable=true)
    public static List<FeedbackQuestion__c> getFormQuestions(Id formId) {
    try {
        return [
            SELECT  Id,
                    Name,
                   Question_Text__c,
                   Input_Type__c,
                   Rating_Type__c,
                   Picklist_Values__c,
                   Feedback_Form__c
            FROM FeedbackQuestion__c
            WHERE Feedback_Form__c = :formId
            ORDER BY Name ASC
        ];
    } catch (Exception e) {
        throw new AuraHandledException('Error fetching questions: ' + e.getMessage());
    }
}

    @AuraEnabled
public static void submitFeedbackResponses(List<FeedbackResponseWrapper> responses) {
    List<Feedback_Response__c> responseRecords = new List<Feedback_Response__c>();
    Id currentUserId = UserInfo.getUserId();
    Date today = Date.today();

    for (FeedbackResponseWrapper r : responses) {
        if (String.isBlank(r.questionId) || String.isBlank(r.answer)) {
            System.debug('Skipping empty response: ' + JSON.serialize(r));
            continue;
        }

        System.debug('Inserting Question ID: ' + r.questionId);
        responseRecords.add(new Feedback_Response__c(
            Question_Lookup__c = r.questionId,  // no need to use Id.valueOf()
            Rating_Answer__c   = r.answer,
            Responder__c       = currentUserId,
            Respondent__c      = currentUserId,
            Month__c           = today,
            OwnerId            = currentUserId
        ));
    }

    try {
        insert responseRecords;
    } catch (DmlException e) {
        System.debug('DML Exception: ' + e.getMessage());
        throw new AuraHandledException('Error saving feedback: ' + e.getDmlMessage(0));
    } catch (Exception e) {
        throw new AuraHandledException('Unexpected error: ' + e.getMessage());
    }
}

public class FeedbackResponseWrapper {
    @AuraEnabled public Id questionId {get; set;}
    @AuraEnabled public String answer{get; set;}
}

@AuraEnabled(cacheable=true)
public static Boolean hasExecutiveSubmittedFeedback() {
    // Get the current logged-in user
    User currentUser = UserController.getCurrentUser();
    
    if (currentUser == null || !currentUser.IsActive) {
        throw new AuraHandledException('User is not active or does not exist.');
    }

    // Get the active feedback form for the user's department
    Feedback_Form__c form = [
        SELECT Id 
        FROM Feedback_Form__c 
        WHERE Active_Flag__c = TRUE 
        AND Department__c = :currentUser.Department__c 
        LIMIT 1
    ];
    
    if (form == null) {
        throw new AuraHandledException('No active form found for the user\'s department.');
    }

    // Get one feedback question associated with the form
    FeedbackQuestion__c question = [
        SELECT Id
        FROM FeedbackQuestion__c 
        WHERE Feedback_Form__c = :form.Id
        LIMIT 1
    ];

    // Check if the current user (executive) has already submitted feedback for that question
    List<Feedback_Response__c> responses = [
        SELECT Id 
        FROM Feedback_Response__c 
        WHERE Question_Lookup__c = :question.Id 
        AND Responder__c = :currentUser.Id
        AND Respondent__c = :currentUser.Id
        LIMIT 1
    ];

    return !responses.isEmpty();
}

@AuraEnabled(cacheable=true)
public static List<Feedback_Response__c> getUserFeedbackResponses() {
    User currentUser = UserController.getCurrentUser();
    if (currentUser == null || !currentUser.IsActive) {
        throw new AuraHandledException('User is not active or does not exist.');
    }
    List<Feedback_Form__c> forms = [
        SELECT Id 
        FROM Feedback_Form__c 
        WHERE Active_Flag__c = TRUE 
        AND Department__c = :currentUser.Department__c 
        LIMIT 1
    ];
    if (forms.isEmpty()) {
        throw new AuraHandledException('No active form found for the user\'s department.');
    }
    Feedback_Form__c form = forms[0];

    // Fetch all questions for that form
    List<FeedbackQuestion__c> questions = [
        SELECT Id 
        FROM FeedbackQuestion__c 
        WHERE Feedback_Form__c = :form.Id
    ];
    
    Set<Id> questionIds = new Set<Id>();
    for (FeedbackQuestion__c q : questions) {
        questionIds.add(q.Id);
    }
    if (questionIds.isEmpty()) {
        return new List<Feedback_Response__c>();
    }
    return [
        SELECT Id, Rating_Answer__c, Question_Lookup__r.Question_Text__c,
        Question_Lookup__r.Rating_Type__c
        FROM Feedback_Response__c
        WHERE Responder__c = :currentUser.Id
        AND Respondent__c = :currentUser.Id
        AND Question_Lookup__c IN :questionIds
    ];
}

@AuraEnabled(cacheable=true)
public static List<User> getExecutivesByRoleHierarchy() {
    User currentUser = [
        SELECT Id, Name, UserRoleId, Department__c
        FROM User 
        WHERE Id = :UserInfo.getUserId()
        LIMIT 1
    ];

    if (currentUser.UserRoleId == null) {
        throw new AuraHandledException('User does not have a role assigned.');
    }

    // Find all roles that are direct children of the current user's role
    List<UserRole> childRoles = [
        SELECT Id 
        FROM UserRole 
        WHERE ParentRoleId = :currentUser.UserRoleId
    ];

    if (childRoles.isEmpty()) {
        return new List<User>();
    }

    Set<Id> childRoleIds = new Set<Id>();
    for (UserRole r : childRoles) {
        childRoleIds.add(r.Id);
    }

    // Find all users with those roles
    List<User> executives = [
        SELECT Id, Name, Email, Department__c, UserRole.Name
        FROM User 
        WHERE UserRoleId IN :childRoleIds
        AND IsActive = TRUE
    ];

    return executives;
}

@AuraEnabled(cacheable=true)
public static List<Feedback_Response__c> getUserFeedbackResponsesFromMangerView(Id userId) {
    // Get the executive user
    User targetUser = [
        SELECT Id, Department__c
        FROM User
        WHERE Id = :userId
        LIMIT 1
    ];

    if (targetUser.Department__c == null) {
        throw new AuraHandledException('The selected user has no department assigned.');
    }

    // Get active form for the executive’s department
    Feedback_Form__c form = [
        SELECT Id 
        FROM Feedback_Form__c 
        WHERE Active_Flag__c = TRUE 
        AND Department__c = :targetUser.Department__c
        LIMIT 1
    ];

    // Get the questions for that form
    List<FeedbackQuestion__c> questions = [
        SELECT Id 
        FROM FeedbackQuestion__c 
        WHERE Feedback_Form__c = :form.Id
    ];

    Set<Id> questionIds = new Set<Id>();
    for (FeedbackQuestion__c q : questions) {
        questionIds.add(q.Id);
    }

    // Get responses submitted by the executive
    return [
        SELECT Id, Rating_Answer__c, Question_Lookup__r.Question_Text__c,
        Question_Lookup__r.Rating_Type__c
        FROM Feedback_Response__c
        WHERE Responder__c = :userId
        AND Respondent__c = :userId
        AND Question_Lookup__c IN :questionIds
    ];
}

@AuraEnabled
public static void submitManagerFeedback(Id executiveId, String feedbackText) {
    if (String.isBlank(feedbackText)) {
        throw new AuraHandledException('Feedback cannot be empty.');
    }

    User executive = [
        SELECT Department__c, Name, Email
        FROM User 
        WHERE Id = :executiveId 
        LIMIT 1
    ];

    Feedback_Form__c activeForm = [
        SELECT Id 
        FROM Feedback_Form__c 
        WHERE Active_Flag__c = TRUE 
        AND Department__c = :executive.Department__c 
        LIMIT 1
    ];

    Manager_Feedback__c mf = new Manager_Feedback__c();
    mf.User__c = executiveId;
    mf.Feedback_Form__c = activeForm.Id;
    mf.Manager_Feedback__c = feedbackText;
    mf.Date__c = Date.today();

    insert mf;
     try {
        User manager = [
            SELECT Name, Email 
            FROM User 
            WHERE Id = :UserInfo.getUserId() 
            LIMIT 1
        ];

        Messaging.SingleEmailMessage mail = new Messaging.SingleEmailMessage();
        mail.setToAddresses(new String[]{executive.Email});
        mail.setSubject('Manager Feedback Received - ' + executive.Name);
        mail.setPlainTextBody(
            'Dear ' + executive.Name + ',\n\n' +
            'Your manager, ' + manager.Name + ', has successfully submitted feedback regarding your performance.' +
            '\n\nYou can view your feedback and manager\'s response in your feedback dashboard.' +
            '\n\nFeedback Dashboard: https://orgfarm-87c96b51e1-dev-ed.develop.lightning.force.com/lightning/n/Feedback_Submission' +
            '\n\nThank you.'
        );

        Messaging.SendEmailResult[] results = Messaging.sendEmail(new Messaging.SingleEmailMessage[]{mail});
        
        if (results != null && results.size() > 0 && !results[0].isSuccess()) {
            System.debug('Email sending failed: ' + results[0].getErrors()[0].getMessage());
        } else {
            System.debug('Email sent successfully to executive: ' + executive.Email);
        }
        
    } catch (Exception e) {
        System.debug('Error sending email to executive: ' + e.getMessage());
    }
}

@AuraEnabled
public static Boolean hasManagerAlreadySubmittedFeedback(Id executiveId) {
    // Get current manager (logged-in user)
    Id managerId = UserInfo.getUserId();

    // Get executive details
    User executive = [
        SELECT Department__c
        FROM User
        WHERE Id = :executiveId
        LIMIT 1
    ];

    // Get active feedback form for the executive's department
    Feedback_Form__c form = [
        SELECT Id
        FROM Feedback_Form__c
        WHERE Active_Flag__c = TRUE
        AND Department__c = :executive.Department__c
        LIMIT 1
    ];

    // Check if manager has already submitted feedback for this executive + form
    List<Manager_Feedback__c> existing = [
        SELECT Id
        FROM Manager_Feedback__c
        WHERE User__c = :executiveId
        AND Feedback_Form__c = :form.Id
        AND CreatedById = :managerId
        LIMIT 1
    ];

    return !existing.isEmpty();
}

@AuraEnabled(cacheable=true)
public static String getManagerFeedbackForCurrentUser() {
    Id currentUserId = UserInfo.getUserId();

    // Get user's department
    User currentUser = [
        SELECT Department__c FROM User WHERE Id = :currentUserId LIMIT 1
    ];

    // Get active form for the department
    Feedback_Form__c form = [
        SELECT Id FROM Feedback_Form__c 
        WHERE Active_Flag__c = TRUE 
        AND Department__c = :currentUser.Department__c 
        LIMIT 1
    ];

    // Check for manager feedback
    List<Manager_Feedback__c> feedbacks = [
        SELECT Manager_Feedback__c 
        FROM Manager_Feedback__c 
        WHERE User__c = :currentUserId 
        AND Feedback_Form__c = :form.Id 
        LIMIT 1
    ];

    return feedbacks.isEmpty() ? null : feedbacks[0].Manager_Feedback__c;
}

@AuraEnabled(cacheable=true)
public static String getManagerFeedbackForManagerView(Id executiveId) {
    Id currentUserId = UserInfo.getUserId();

    User executive = [
        SELECT Department__c
        FROM User
        WHERE Id = :executiveId
        LIMIT 1
    ];

    Feedback_Form__c form = [
        SELECT Id FROM Feedback_Form__c 
        WHERE Active_Flag__c = TRUE 
        AND Department__c = :executive.Department__c 
        LIMIT 1
    ];

    List<Manager_Feedback__c> feedbacks = [
        SELECT Manager_Feedback__c
        FROM Manager_Feedback__c 
        WHERE User__c = :executiveId 
        AND Feedback_Form__c = :form.Id
        AND CreatedById = :currentUserId
        LIMIT 1
    ];
    return feedbacks.isEmpty() ? null : feedbacks[0].Manager_Feedback__c;
}

@AuraEnabled(cacheable=true)
public static Boolean hasExecutiveSubmittedTheFeedback(Id executiveId) {
    
    User executive = [
        SELECT Id, Department__c
        FROM User
        WHERE Id = :executiveId
        LIMIT 1
    ];

    if (executive.Department__c == null) {
        throw new AuraHandledException('Executive does not have a department assigned.');
    }

    Feedback_Form__c form = [
        SELECT Id
        FROM Feedback_Form__c
        WHERE Active_Flag__c = TRUE
        AND Department__c = :executive.Department__c
        LIMIT 1
    ];

    List<FeedbackQuestion__c> questions = [
        SELECT Id
        FROM FeedbackQuestion__c
        WHERE Feedback_Form__c = :form.Id
        LIMIT 1
    ];
    if (questions.isEmpty()) {
        return false;
    }
    Id questionId = questions[0].Id;

    List<Feedback_Response__c> responses = [
        SELECT Id
        FROM Feedback_Response__c
        WHERE Responder__c = :executiveId
        AND Respondent__c = :executiveId
        AND Question_Lookup__c = :questionId
        LIMIT 1
    ];

    return !responses.isEmpty();
}

@AuraEnabled
public static Map<String, Object> notifyManagerAfterFeedbackRoleHierarchy(Id employeeId) {
    Map<String, Object> response = new Map<String, Object>();

    try {
        User employee = [SELECT Id, Name, Email, UserRoleId FROM User WHERE Id = :employeeId LIMIT 1];
        response.put('employee', employee.Name);

        if (employee.UserRoleId == null) {
            throw new AuraHandledException('Employee has no role assigned');
        }

        UserRole empRole = [SELECT Id, ParentRoleId FROM UserRole WHERE Id = :employee.UserRoleId LIMIT 1];
        response.put('employeeRole', empRole.Id);
        User manager;
        if (empRole.ParentRoleId == null) {
            manager = employee;
            System.debug('No parent role found, sending email to the employee (CEO case).');
            } else {
            manager = [SELECT Id, Name, Email FROM User WHERE UserRoleId = :empRole.ParentRoleId AND IsActive = TRUE LIMIT 1];}
            System.debug('=== MANAGER ===');
            System.debug('Name: ' + manager.Name);
            System.debug('Email: ' + manager.Email);

            response.put('ManagerExist', true);
            response.put('manager', manager.Name);
            response.put('managerEmail', manager.Email);

            // Email debug info
            Integer currentInvocations = Limits.getEmailInvocations();
            Integer maxInvocations = Limits.getLimitEmailInvocations();
            response.put('emailLimits', currentInvocations + '/' + maxInvocations);
            System.debug('Email limits: ' + currentInvocations + '/' + maxInvocations);

            // Prepare and send email
            Messaging.SingleEmailMessage mail = new Messaging.SingleEmailMessage();
            mail.setToAddresses(new String[]{manager.Email});
            mail.setSubject('Feedback Submitted: ' + employee.Name);
            mail.setPlainTextBody(
                'Dear ' + manager.Name + ',\n\n' +
                'The employee ' + employee.Name + ' has successfully submitted their monthly feedback form.' +
                '\n\nWe kindly request you to provide your feedback for this employee at your earliest convenience.' +
                '\n\nYou can provide your feedback here: https://orgfarm-87c96b51e1-dev-ed.develop.lightning.force.com/lightning/n/ManagerView' +
                '\n\nThank you.'
            );

            Messaging.SendEmailResult[] results = Messaging.sendEmail(new Messaging.SingleEmailMessage[]{mail});
            if (results != null && results.size() > 0) {
                Boolean success = results[0].isSuccess();
                response.put('emailSent', success);
                System.debug('SendEmail Success: ' + success);
                if (!success) {
                    String errorMsg = results[0].getErrors()[0].getMessage();
                    System.debug('SendEmail Error: ' + errorMsg);
                    response.put('emailError', errorMsg);
                }
            } else {
                response.put('emailSent', false);
                response.put('emailError', 'No sendEmailResult returned.');
                System.debug('SendEmail returned no result.');
            }
        
    } catch (Exception e) {
        String errMsg = e.getMessage();
        String stack = e.getStackTraceString();
        System.debug('=== ERROR ===');
        System.debug('Error: ' + errMsg);
        System.debug('Stack: ' + stack);
        response.put('error', errMsg);
        response.put('stackTrace', stack);
    }
    return response;
}

@AuraEnabled(cacheable=true)
public static List<Feedback_Response__c> getUserFeedbackResponsesByMonthYear(Integer year, Integer month) {
    User currentUser = UserController.getCurrentUser();
    if (currentUser == null || !currentUser.IsActive) {
        throw new AuraHandledException('User is not active or does not exist.');
    }
    // Get all forms for user's department in the selected month/year
    List<Feedback_Form__c> forms = [
        SELECT Id 
        FROM Feedback_Form__c 
        WHERE Department__c = :currentUser.Department__c 
        AND CALENDAR_YEAR(First_Day_Of_The_Applicable_Month__c) = :year
        AND CALENDAR_MONTH(First_Day_Of_The_Applicable_Month__c) = :month
    ];
    if (forms.isEmpty()) {
        return new List<Feedback_Response__c>();
    }
    Set<Id> formIds = new Set<Id>();
    for (Feedback_Form__c f : forms) formIds.add(f.Id);

    // Get all questions for those forms
    List<FeedbackQuestion__c> questions = [
        SELECT Id FROM FeedbackQuestion__c WHERE Feedback_Form__c IN :formIds
    ];
    Set<Id> questionIds = new Set<Id>();
    for (FeedbackQuestion__c q : questions) questionIds.add(q.Id);

    if (questionIds.isEmpty()) {
        return new List<Feedback_Response__c>();
    }
    return [
        SELECT Id, Rating_Answer__c, Question_Lookup__r.Question_Text__c,
               Question_Lookup__r.Rating_Type__c
        FROM Feedback_Response__c
        WHERE Responder__c = :currentUser.Id
        AND Respondent__c = :currentUser.Id
        AND Question_Lookup__c IN :questionIds
    ];
}

@AuraEnabled(cacheable=true)
public static String getManagerFeedbackForCurrentUserByMonthYear(Integer year, Integer month) {
    Id currentUserId = UserInfo.getUserId();

    // Get user's department
    User currentUser = [
        SELECT Department__c FROM User WHERE Id = :currentUserId LIMIT 1
    ];

    // Get the feedback form for the department and selected month/year
    List<Feedback_Form__c> forms = [
        SELECT Id FROM Feedback_Form__c 
        WHERE Department__c = :currentUser.Department__c
        AND CALENDAR_YEAR(First_Day_Of_The_Applicable_Month__c) = :year
        AND CALENDAR_MONTH(First_Day_Of_The_Applicable_Month__c) = :month
        LIMIT 1
    ];
    if (forms.isEmpty()) return null;

    // Check for manager feedback for this form
    List<Manager_Feedback__c> feedbacks = [
        SELECT Manager_Feedback__c 
        FROM Manager_Feedback__c 
        WHERE User__c = :currentUserId 
        AND Feedback_Form__c = :forms[0].Id
        LIMIT 1
    ];

    return feedbacks.isEmpty() ? null : feedbacks[0].Manager_Feedback__c;
}



}