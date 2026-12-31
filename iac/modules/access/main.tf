# What each service may do in AWS: send to its own topic, read its own queues, nothing else. The pods sign in with their
# Kubernetes account (EKS Pod Identity), so there is no key to steal or to renew.
variable "environment" {
  type = string
}

variable "topics" {
  description = "The output of modules/messaging."
  type        = map(string)
}

variable "queues" {
  description = "The output of modules/messaging."
  type        = map(object({ arn = string, dead_arn = string, reader = string, url = string }))
}

locals {
  services = toset(concat(keys(var.topics), [for queue in var.queues : queue.reader]))
}

data "aws_iam_policy_document" "pods_may_sign_in" {
  statement {
    actions = ["sts:AssumeRole", "sts:TagSession"]

    principals {
      type        = "Service"
      identifiers = ["pods.eks.amazonaws.com"]
    }
  }
}

data "aws_iam_policy_document" "service" {
  for_each = local.services

  dynamic "statement" {
    for_each = contains(keys(var.topics), each.value) ? [var.topics[each.value]] : []
    content {
      actions   = ["sns:Publish"]
      resources = [statement.value]
    }
  }

  dynamic "statement" {
    for_each = [for queue in var.queues : queue if queue.reader == each.value]
    content {
      actions   = ["sqs:ReceiveMessage", "sqs:DeleteMessage", "sqs:GetQueueAttributes"]
      resources = [statement.value.arn]
    }
  }

  dynamic "statement" {
    for_each = [for queue in var.queues : queue if queue.reader == each.value]
    content {
      # Only to count what failed.
      actions   = ["sqs:GetQueueUrl", "sqs:GetQueueAttributes"]
      resources = [statement.value.dead_arn]
    }
  }
}

resource "aws_iam_role" "service" {
  for_each           = local.services
  name               = "volan-${var.environment}-${each.value}"
  assume_role_policy = data.aws_iam_policy_document.pods_may_sign_in.json
}

resource "aws_iam_role_policy" "service" {
  for_each = local.services
  name     = "own-topic-and-queues"
  role     = aws_iam_role.service[each.value].id
  policy   = data.aws_iam_policy_document.service[each.value].json
}

output "roles" {
  value = { for service, role in aws_iam_role.service : service => role.arn }
}
