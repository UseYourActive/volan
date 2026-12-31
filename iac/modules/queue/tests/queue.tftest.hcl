mock_provider "aws" {
  mock_resource "aws_sqs_queue" {
    defaults = { arn = "arn:aws:sqs:eu-central-1:000000000000:some.fifo" }
  }
  mock_data "aws_iam_policy_document" {
    defaults = { json = "{}" }
  }
}

variables {
  name   = "orders-shipments"
  topics = { parcels = { arn = "arn:aws:sns:eu-central-1:000000000000:parcels-events.fifo", types = ["ParcelLeft"] } }
}

run "failed_messages_wait_for_a_person" {
  assert {
    condition     = jsondecode(aws_sqs_queue.this.redrive_policy).maxReceiveCount == 5 && aws_sqs_queue.dead.message_retention_seconds == 1209600
    error_message = "A failed message must go to the dead letter queue and stay there for 14 days."
  }
}

run "only_the_wanted_types_come_in" {
  assert {
    condition     = jsondecode(aws_sns_topic_subscription.this["parcels"].filter_policy).type[0] == "ParcelLeft"
    error_message = "The queue must only get the types it asks for."
  }
}
