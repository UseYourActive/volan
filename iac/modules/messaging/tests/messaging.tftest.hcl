# Runs without AWS: the provider only pretends.
mock_provider "aws" {
  mock_resource "aws_sns_topic" {
    defaults = { arn = "arn:aws:sns:eu-central-1:000000000000:some-events.fifo" }
  }
  mock_resource "aws_sqs_queue" {
    defaults = { arn = "arn:aws:sqs:eu-central-1:000000000000:some.fifo" }
  }
  mock_data "aws_iam_policy_document" {
    defaults = { json = "{}" }
  }
}

run "every_queue_has_a_reader" {
  assert {
    condition     = alltrue([for queue in output.queues : contains(keys(output.topics), queue.reader) || queue.reader == "tests"])
    error_message = "A queue is read by a service that is not in tellers. Is its name misspelled?"
  }
}

run "a_queue_can_hear_a_service" {
  variables {
    more_queues = { "seen" = { reader = "tests", hears = { "garage" = [] } } }
  }
  assert {
    condition     = contains(keys(output.queues), "seen")
    error_message = "The additional queue is missing."
  }
}
