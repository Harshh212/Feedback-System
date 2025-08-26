global class FeedbackFormScheduler implements Schedulable {
    global void execute(SchedulableContext sc) {
        FeedbackFormUtility.activateMonthlyForms();
    }
}