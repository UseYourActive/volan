# A queue with everything a queue needs: a second one for messages that failed too often, and the right for its topics to
# send into it. There is no other way to make a queue in this repository.
variable "name" {
  description = "Without .fifo, for example orders-shipments."
  type        = string
}

variable "topics" {
  description = "Topics that send into this queue, by a short name: ARN, and the event types it wants. Without types it gets all."
  type = map(object({
    arn   = string
    types = optional(list(string), [])
  }))
  default = {}
}

variable "seconds_for_the_work" {
  description = "How long a message stays hidden while one copy of the service works on it. Six times the usual work."
  type        = number
  default     = 60
}

variable "tries" {
  description = "After this many failures a message waits for a person in the dead letter queue."
  type        = number
  default     = 5
}

resource "aws_sqs_queue" "dead" {
  name                      = "${var.name}-dlq.fifo"
  fifo_queue                = true
  message_retention_seconds = 14 * 24 * 60 * 60 # the most AWS allows
  sqs_managed_sse_enabled   = true
}

resource "aws_sqs_queue" "this" {
  name                       = "${var.name}.fifo"
  fifo_queue                 = true
  deduplication_scope        = "messageGroup"
  fifo_throughput_limit      = "perMessageGroupId"
  visibility_timeout_seconds = var.seconds_for_the_work
  message_retention_seconds  = 7 * 24 * 60 * 60
  receive_wait_time_seconds  = 10
  sqs_managed_sse_enabled    = true
  redrive_policy = jsonencode({
    deadLetterTargetArn = aws_sqs_queue.dead.arn
    maxReceiveCount     = var.tries
  })
}

data "aws_iam_policy_document" "topics_may_send" {
  count = length(var.topics) > 0 ? 1 : 0

  statement {
    actions   = ["sqs:SendMessage"]
    resources = [aws_sqs_queue.this.arn]

    principals {
      type        = "Service"
      identifiers = ["sns.amazonaws.com"]
    }

    condition {
      test     = "ArnEquals"
      variable = "aws:SourceArn"
      values   = [for topic in var.topics : topic.arn]
    }
  }
}

resource "aws_sqs_queue_policy" "topics_may_send" {
  count     = length(var.topics) > 0 ? 1 : 0
  queue_url = aws_sqs_queue.this.id
  policy    = data.aws_iam_policy_document.topics_may_send[0].json
}

resource "aws_sns_topic_subscription" "this" {
  for_each             = var.topics
  topic_arn            = each.value.arn
  protocol             = "sqs"
  endpoint             = aws_sqs_queue.this.arn
  raw_message_delivery = true
  filter_policy        = length(each.value.types) > 0 ? jsonencode({ type = each.value.types }) : null
}

output "arn" {
  value = aws_sqs_queue.this.arn
}

output "dead_arn" {
  value = aws_sqs_queue.dead.arn
}

output "url" {
  value = aws_sqs_queue.this.id
}
